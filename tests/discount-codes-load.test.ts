import { beforeEach, describe, expect, it, vi } from "vitest"

// Reading the discount codes from the database: a good answer becomes the rows the screen shows, a refusal is reported, and an answer that is not what
// the portal expects is named instead of showing a half-working list. The database is stood in for.
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }))
vi.mock("@/lib/supabase", () => ({ supabase: { rpc }, liveMode: true }))
vi.mock("@/lib/api", async (original) => ({ ...(await original<typeof import("@/lib/api")>()), rpcCall: (fn: string, args?: object) => rpc(fn, args ?? {}) }))

import { forgetCached } from "@/lib/page-cache"
import { batchCsv, loadCodes } from "@/lib/discount-codes-data"

const row = {
  id: "c1",
  batchId: "b1",
  edition: "December 2026",
  campus: "Karen",
  code: "ABCD2345",
  percent: 100,
  createdAt: "2026-11-01T10:00:00+00:00",
  voided: false,
  usedAt: null,
  usedBy: null,
}

beforeEach(() => {
  rpc.mockReset()
  forgetCached("screen", "codes")
  vi.spyOn(console, "error").mockImplementation(() => undefined)
})

describe("loading the discount codes", () => {
  it("turns the database's rows into the rows the Discounts screen shows", async () => {
    rpc.mockResolvedValue({
      data: { ok: true, codes: [row, { ...row, id: "c2", code: "EFGH6789", usedAt: "2026-11-02T08:00:00+00:00", usedBy: "Jane Wanjiru" }] },
      error: null,
    })
    const [unused, used] = await loadCodes()
    expect(unused.createdAt).toBeInstanceOf(Date)
    expect(unused.usedAt).toBeNull()
    expect(used).toMatchObject({ code: "EFGH6789", usedBy: "Jane Wanjiru" })
    expect(used.usedAt).toBeInstanceOf(Date)
  })

  it("keeps the camp of whoever used a code, and has none for a code nobody used or a database that does not send it yet", async () => {
    rpc.mockResolvedValue({
      data: { ok: true, codes: [row, { ...row, id: "c2", usedAt: "2026-11-02T08:00:00+00:00", usedBy: "Jane Wanjiru", usedCamp: "MYA" }] },
      error: null,
    })
    const [unused, used] = await loadCodes()
    expect(unused.usedCamp).toBeNull()
    expect(used.usedCamp).toBe("MYA")
  })

  it("puts that camp in the downloaded list", async () => {
    rpc.mockResolvedValue({
      data: { ok: true, codes: [row, { ...row, id: "c2", usedAt: "2026-11-02T08:00:00+00:00", usedBy: "Jane Wanjiru", usedCamp: "MYA" }] },
      error: null,
    })
    const lines = batchCsv({ campus: "Karen", percent: 100, codes: await loadCodes() }).split("\r\n")
    expect(lines[0]).toContain("Used by camp")
    expect(lines[1].endsWith('"Unused","-","-"')).toBe(true)
    expect(lines[2].endsWith('"Used","Jane Wanjiru","MYA"')).toBe(true)
  })

  it("reports a refusal, as before", async () => {
    rpc.mockResolvedValue({ data: { ok: false, reason: "forbidden" }, error: null })
    await expect(loadCodes()).rejects.toThrow("Couldn't load the codes.")
  })

  it("names the field when a code is not what the portal expects", async () => {
    rpc.mockResolvedValue({ data: { ok: true, codes: [{ ...row, percent: "all of it" }] }, error: null })
    await expect(loadCodes()).rejects.toThrow(/Discount codes came back in a shape this app does not expect \(codes\[0\]\.percent/)
  })
})
