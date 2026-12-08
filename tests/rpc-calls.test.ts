import { beforeEach, describe, expect, it, vi } from "vitest"

// The portal's two ways of calling the database, with a stand-in connection: the right function and arguments are sent, a refusal becomes
// an ApiError the screens can show, and a missing connection fails clearly. (The list of functions itself is checked against the real
// schema by the welcome project's rpc-schema.test.ts.)
const rpc = vi.fn()
vi.mock("@/lib/supabase", () => ({ supabase: { rpc }, liveMode: true }))

import { ApiError, rpcCall, rpcOk } from "@/lib/api"

beforeEach(() => rpc.mockReset())

describe("rpcOk", () => {
  it("sends the function name and its arguments, and returns the answer", async () => {
    rpc.mockResolvedValue({ data: { ok: true, ids: ["a"] }, error: null })
    expect(await rpcOk("cancel_registration", { attendee: "abc" })).toEqual({ ok: true, ids: ["a"] })
    expect(rpc).toHaveBeenCalledWith("cancel_registration", { attendee: "abc" })
  })

  it("calls a function with no arguments", async () => {
    rpc.mockResolvedValue({ data: { ok: true }, error: null })
    await rpcOk("note_password_changed")
    expect(rpc).toHaveBeenCalledWith("note_password_changed", {})
  })

  it("turns a refusal into an ApiError with the server's message", async () => {
    rpc.mockResolvedValue({ data: { ok: false, message: "You don't have permission." }, error: null })
    await expect(rpcOk("remove_staff", { staff_id: "x" })).rejects.toThrow(new ApiError("You don't have permission."))
  })

  it("fails on a transport error", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "network down" } })
    await expect(rpcOk("check_in", { ids: ["a"] })).rejects.toThrow("network down")
  })
})

describe("rpcCall", () => {
  it("hands back what the database answered, untouched", async () => {
    rpc.mockResolvedValue({ data: { ok: true, version: 3 }, error: null })
    expect(await rpcCall("setup_version")).toEqual({ data: { ok: true, version: 3 }, error: null })
    expect(rpc).toHaveBeenCalledWith("setup_version", {})
  })

  it("passes arguments through", async () => {
    rpc.mockResolvedValue({ data: {}, error: null })
    await rpcCall("records_for_editions", { editions: ["e1", "e2"] })
    expect(rpc).toHaveBeenCalledWith("records_for_editions", { editions: ["e1", "e2"] })
  })
})
