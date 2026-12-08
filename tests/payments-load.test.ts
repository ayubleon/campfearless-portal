// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// Reading the payments list from the database: what a good answer turns into, and what happens when the answer is a refusal or is not what the portal
// expects. The database is stood in for.
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock("@/lib/supabase", () => ({ supabase: { rpc }, liveMode: true }))
vi.mock("@/lib/api", async (original) => ({ ...(await original<typeof import("@/lib/api")>()), rpcCall: (fn: string, args?: object) => rpc(fn, args ?? {}) }))

import { ApiError } from "@/lib/api"
import { cacheFor, forgetCached } from "@/lib/page-cache"
import { loadServerPayments } from "@/lib/payments-data"

const row = {
  id: "p1",
  code: "ABC123XYZ0",
  kind: "Camper",
  people: [{ name: "Jane Wanjiru", age: 16 }],
  camp: "MYF",
  campus: "Kilimani",
  expected: 2000,
  amount: 2000,
  status: "pending",
  registeredBy: "Online",
  createdAt: "2026-11-01T10:00:00+00:00",
}

beforeEach(() => {
  rpc.mockReset()
  forgetCached("screen", "payments")
  vi.spyOn(console, "error").mockImplementation(() => undefined)
})

afterEach(() => vi.useRealTimers())

describe("loading the payments list", () => {
  it("reuses the list for a minute and reads it again after that", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    rpc.mockResolvedValue({ data: [row], error: null })
    await loadServerPayments()
    vi.advanceTimersByTime(cacheFor - 1)
    await loadServerPayments()
    expect(rpc).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(1)
    await loadServerPayments()
    expect(rpc).toHaveBeenCalledTimes(2)
  })

  it("turns the database's rows into the rows the Payments screen shows", async () => {
    rpc.mockResolvedValue({ data: [row], error: null })
    const [payment] = await loadServerPayments()
    expect(payment).toMatchObject({ id: "p1", code: "ABC123XYZ0", campus: "Kilimani", amount: "2000", status: "pending", registeredBy: "Online" })
  })

  it("shows a facilitator who serves both camps, which the database sends with no camp, as Both instead of failing the whole list", async () => {
    rpc.mockResolvedValue({ data: [{ ...row, kind: "Facilitator", camp: null }], error: null })
    const [payment] = await loadServerPayments()
    expect(payment.camp).toBe("Both")
  })

  it("shows a code with no campus and no people left as an empty campus and an empty list", async () => {
    rpc.mockResolvedValue({ data: [{ ...row, campus: null, people: null, amount: null }], error: null })
    const [payment] = await loadServerPayments()
    expect(payment).toMatchObject({ campus: "", people: [], amount: "" })
  })

  it("passes on the database's reason when the person may not see payments", async () => {
    rpc.mockResolvedValue({ data: { ok: false, message: "You don't have access to payments." }, error: null })
    await expect(loadServerPayments()).rejects.toThrow(new ApiError("You don't have access to payments."))
  })

  it("names the field when a row is not what the portal expects, instead of showing a broken screen", async () => {
    rpc.mockResolvedValue({ data: [{ ...row, expected: "two thousand" }], error: null })
    await expect(loadServerPayments()).rejects.toThrow(/Payments came back in a shape this app does not expect \(\[0\]\.expected/)
  })
})
