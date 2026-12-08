// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// Camp setup, Users and roles and Campuses and networks are opened rarely, so once read they are reused for five minutes before the portal asks the
// database again. The database is stood in for.
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock("@/lib/supabase", () => ({ supabase: { rpc }, liveMode: true }))
vi.mock("@/lib/api", async (original) => ({ ...(await original<typeof import("@/lib/api")>()), rpcCall: (fn: string, args?: object) => rpc(fn, args ?? {}) }))

import { clearPageCache, setupCacheFor } from "@/lib/page-cache"
import { hydrateFromServer } from "@/lib/hydrate"

const staffAnswer = { ok: true, users: [], roles: [] }
const staffReads = () => rpc.mock.calls.filter(([name]) => name === "staff_state").length

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  clearPageCache()
  rpc
    .mockReset()
    .mockImplementation(async (name: string) =>
      name === "staff_state" ? { data: staffAnswer, error: null } : { data: null, error: { message: "not available" } }
    )
})
afterEach(() => vi.useRealTimers())

describe("how long Users and roles is reused", () => {
  it("is read once, reused for five minutes, then read again", async () => {
    await hydrateFromServer(["staff"], { owner: "user-1", fresh: false })
    expect(staffReads()).toBe(1)

    vi.advanceTimersByTime(setupCacheFor - 1)
    await hydrateFromServer(["staff"], { owner: "user-1", fresh: false })
    expect(staffReads()).toBe(1)

    vi.advanceTimersByTime(1)
    await hydrateFromServer(["staff"], { owner: "user-1", fresh: false })
    expect(staffReads()).toBe(2)
  })

  it("reads again straight away after a save, whatever the age", async () => {
    await hydrateFromServer(["staff"], { owner: "user-1", fresh: false })
    await hydrateFromServer(["staff"], { fresh: true })
    expect(staffReads()).toBe(2)
  })
})
