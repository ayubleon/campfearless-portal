import { beforeEach, describe, expect, it, vi } from "vitest"

// What the portal does when the database can't be read after sign-in: a failed load stops the sign-in (so no one works from half the data), a refresh
// keeps what is on screen, says why in the console and warns the person the screen may be behind, and a role that may not read a list just gets that list empty.
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock("@/lib/supabase", () => ({ supabase: { rpc }, liveMode: true }))
// The stand-in connection goes in at rpcCall, the one door every read uses.
vi.mock("@/lib/api", async (original) => ({ ...(await original<typeof import("@/lib/api")>()), rpcCall: (fn: string, args?: object) => rpc(fn, args ?? {}) }))

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }))
vi.mock("sonner", () => ({ toast: { error: toastError } }))

import { ApiError } from "@/lib/api"
import { hydrateFromServer } from "@/lib/hydrate"

const forbidden = { data: { ok: false, reason: "forbidden" }, error: null }
beforeEach(() => {
  rpc.mockReset()
  toastError.mockReset()
  vi.spyOn(console, "error").mockImplementation(() => undefined)
})

describe("hydrateFromServer when reading fails", () => {
  it("throws at sign-in when the connection drops, so the portal shows the load-failed screen", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "Failed to fetch" } })
    await expect(hydrateFromServer(["camp", "staff", "campuses"], { owner: "user-1" })).rejects.toThrow()
  })

  it("throws at sign-in when an answer is in the wrong shape", async () => {
    rpc.mockResolvedValue({ data: { ok: true, users: "nope" }, error: null })
    await expect(hydrateFromServer(["staff"], { owner: "user-2" })).rejects.toThrow(/Users and roles came back in a shape/)
  })

  it("does not throw for a refresh: it keeps the screen, logs the reason and tells the person the screen may be out of date", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "Failed to fetch" } })
    await expect(hydrateFromServer(["staff"], { fresh: true })).resolves.toBeUndefined()
    expect(console.error).toHaveBeenCalled()
    expect(toastError).toHaveBeenCalledTimes(1)
    expect(toastError.mock.calls[0][0]).toMatch(/out of date/)
  })

  it("shows no message for a refresh that works, or for a list the role may not read", async () => {
    rpc.mockResolvedValue(forbidden)
    await hydrateFromServer(["staff", "campuses"], { fresh: true })
    expect(toastError).not.toHaveBeenCalled()
  })

  it("leaves the message to the load-failed screen when the failure is at sign-in", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "Failed to fetch" } })
    await expect(hydrateFromServer(["staff"], { owner: "user-4" })).rejects.toThrow()
    expect(toastError).not.toHaveBeenCalled()
  })

  it("treats a list the role may not read as empty, not as a failure", async () => {
    rpc.mockResolvedValue(forbidden)
    await expect(hydrateFromServer(["staff", "campuses"], { owner: "user-3", fresh: true })).resolves.toBeUndefined()
  })

  it("carries the database's reason on the error", () => {
    expect(new ApiError("No.", "forbidden").reason).toBe("forbidden")
  })
})
