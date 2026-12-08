import { describe, expect, it } from "vitest"
import {
  addDays,
  discountOf,
  dailyTrend,
  daysInRange,
  showLimitLine,
  discountKind,
  weekStart,
  weeklyTrend,
  whenBounds,
  kenyaDay,
  peakDay,
  runningTotal,
  trendCampers,
  trendMarkers,
  trendTotals,
} from "@/lib/registration-trend"
import { makeCamper } from "./fixtures"

const at = (iso: string, extra = {}) => makeCamper({ registeredAt: iso, ...extra })
const waiver = { issuedAt: new Date(), issuedById: "u1", source: "In advance" as const }

describe("registration trend", () => {
  it("counts a registration by its Kenya day", () => {
    expect(kenyaDay("2026-10-14T20:59:00Z")).toBe("2026-10-14")
    expect(kenyaDay("2026-10-14T21:00:00Z")).toBe("2026-10-15")
  })

  it("splits natural, discounted and paid walk-in registrations", () => {
    const days = dailyTrend([
      at("2026-10-01T08:00:00Z"),
      at("2026-10-01T09:00:00Z", { waiver, paymentId: null }),
      at("2026-10-01T10:00:00Z", { paymentId: null }),
      at("2026-10-01T11:00:00Z", { channel: "Walk-in" }),
    ])
    expect(days).toEqual([{ day: "2026-10-01", natural: 1, discounted: 2, walkIn: 1, total: 4 }])
  })

  it("fills quiet days with zero and can run on to a later day", () => {
    const days = dailyTrend([at("2026-10-01T08:00:00Z"), at("2026-10-04T08:00:00Z")], "2026-10-05")
    expect(days.map((d) => [d.day, d.total])).toEqual([
      ["2026-10-01", 1],
      ["2026-10-02", 0],
      ["2026-10-03", 0],
      ["2026-10-04", 1],
      ["2026-10-05", 0],
    ])
    expect(dailyTrend([])).toEqual([])
  })

  it("adds up a running total and finds peaks", () => {
    const days = dailyTrend([at("2026-10-01T08:00:00Z"), at("2026-10-02T08:00:00Z"), at("2026-10-02T09:00:00Z", { waiver, paymentId: null })])
    expect(runningTotal(days).map((d) => d.total)).toEqual([1, 3])
    expect(peakDay(days, "total")).toEqual({ day: "2026-10-02", count: 2 })
    expect(peakDay(days, "discounted")).toEqual({ day: "2026-10-02", count: 1 })
    expect(peakDay(dailyTrend([]), "total")).toBeNull()
    expect(trendTotals(days)).toMatchObject({ natural: 2, discounted: 1, total: 3, discountedShare: 33 })
  })

  it("filters by edition, camp and campus and skips records with no time", () => {
    const list = [
      at("2026-10-01T08:00:00Z"),
      at("2026-10-01T08:00:00Z", { camp: "MYA" }),
      at("2026-10-01T08:00:00Z", { campus: "Beta" }),
      at("2026-10-01T08:00:00Z", { editionId: "e2" }),
      makeCamper(),
    ]
    expect(trendCampers(list, { editionIds: ["e1"], camps: ["MYF"], campus: "all" })).toHaveLength(2)
    expect(trendCampers(list, { editionIds: ["e1"], camps: ["MYF"], campus: "Beta" })).toHaveLength(1)
  })

  it("places the camp's own dates on the timeline", () => {
    expect(addDays("2026-11-30", -14)).toBe("2026-11-16")
    const details = { opens: new Date(2026, 9, 1), closes: new Date(2026, 10, 30) }
    expect(trendMarkers(details, true).map((m) => m.day)).toEqual(["2026-10-01", "2026-11-16", "2026-11-30"])
    expect(trendMarkers(details, false)).toHaveLength(2)
  })

  it("tells the kinds of discount apart and can show just one", () => {
    const full = at("2026-10-01T08:00:00Z", { paymentId: null, discountPercent: 100 })
    const part = at("2026-10-01T08:00:00Z", { discountPercent: 50 })
    const staff = at("2026-10-01T08:00:00Z", { waiver, paymentId: null })
    const natural = at("2026-10-01T08:00:00Z")
    expect([full, part, staff, natural].map(discountKind)).toEqual(["full", "part", "staff", null])
    const list = [full, part, staff, natural]
    expect(dailyTrend(list)[0]).toMatchObject({ natural: 1, discounted: 3 })
    expect(dailyTrend(list, undefined, "full")[0]).toMatchObject({ natural: 1, discounted: 1, total: 2 })
  })

  it("keeps only the days in a date range", () => {
    const days = dailyTrend([at("2026-10-01T08:00:00Z"), at("2026-10-05T08:00:00Z")])
    expect(daysInRange(days, "2026-10-02", "2026-10-04").map((d) => d.day)).toEqual(["2026-10-02", "2026-10-03", "2026-10-04"])
    expect(daysInRange(days, null, null)).toHaveLength(5)
  })

  it("turns a When choice into days like the audit log", () => {
    expect(whenBounds("all", { from: null, to: null }, "2026-11-13")).toEqual({ from: null, to: null })
    expect(whenBounds("today", { from: null, to: null }, "2026-11-13")).toEqual({ from: "2026-11-13", to: null })
    expect(whenBounds("7d", { from: null, to: null }, "2026-11-13").from).toBe("2026-11-07")
    expect(whenBounds("30d", { from: null, to: null }, "2026-11-13").from).toBe("2026-10-15")
    expect(whenBounds("custom", { from: "2026-10-02", to: null }, "2026-11-13")).toEqual({ from: "2026-10-02", to: "2026-10-02" })
  })

  it("groups days into weeks starting on Monday", () => {
    expect(weekStart("2026-10-05")).toBe("2026-10-05") // a Monday
    expect(weekStart("2026-10-11")).toBe("2026-10-05") // the Sunday after it
    const days = dailyTrend([at("2026-10-04T08:00:00Z"), at("2026-10-05T08:00:00Z"), at("2026-10-07T08:00:00Z", { waiver, paymentId: null })])
    expect(weeklyTrend(days)).toEqual([
      { day: "2026-09-28", natural: 1, discounted: 0, walkIn: 0, total: 1 },
      { day: "2026-10-05", natural: 1, discounted: 1, walkIn: 0, total: 2 },
    ])
  })

  it("draws the limit line only when registrations are close enough to matter", () => {
    expect(showLimitLine(127, 1000)).toBe(false)
    expect(showLimitLine(400, 1000)).toBe(true)
    expect(showLimitLine(5, 0)).toBe(false)
  })

  it("labels a camper's discount for Reports: 100% waived, part discount or none", () => {
    expect(discountOf(at("2026-10-01T08:00:00Z"))).toEqual({ group: "No discount", text: "-" })
    expect(discountOf(at("2026-10-01T08:00:00Z", { discountPercent: 50 }))).toEqual({ group: "Part discount", text: "50%" })
    expect(discountOf(at("2026-10-01T08:00:00Z", { discountPercent: 100, paymentId: null }))).toEqual({ group: "100% (waived)", text: "100%" })
    expect(discountOf(at("2026-10-01T08:00:00Z", { waiver, paymentId: null }))).toEqual({ group: "100% (waived)", text: "100%" }) // an old waiver with no code
  })
})
