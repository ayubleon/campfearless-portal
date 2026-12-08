import { describe, expect, it } from "vitest"

import { atClosingTime, closingMoment, formatClosingTime, hasClosed, isEndOfDay, kenyaNow, parseClosingTime } from "@/lib/closing-time"

// The time of day the registration link closes. The database applies the same rule (supabase/tests/registration-closing-time.test.ts), so a camper sees
// the link open or closed the same way on the public page, in the portal and when they press Submit.
describe("the closing time", () => {
  it("reads what the database and a time field send, and falls back to the end of the day", () => {
    expect(parseClosingTime("17:00:00")).toBe("17:00")
    expect(parseClosingTime("09:05")).toBe("09:05")
    expect(parseClosingTime(null)).toBe("23:59")
    expect(parseClosingTime("")).toBe("23:59")
    expect(parseClosingTime("25:00")).toBe("23:59")
  })

  it("is written the same way everywhere", () => {
    expect(formatClosingTime("17:00")).toBe("5:00 PM")
    expect(formatClosingTime("23:59")).toBe("11:59 PM")
    expect(formatClosingTime("00:30")).toBe("12:30 AM")
    expect(formatClosingTime("12:00")).toBe("12:00 PM")
    expect(isEndOfDay("23:59:00")).toBe(true)
    expect(isEndOfDay("17:00")).toBe(false)
  })

  it("adds the time to the countdown wording only when it is not the end of the day", () => {
    expect(atClosingTime("23:59")).toBe("")
    expect(atClosingTime("17:00")).toBe(" at 5:00 PM")
  })

  it("stays open through the whole minute that is set and is closed from the next", () => {
    expect(hasClosed("2026-11-30", "17:00", "2026-11-30 17:00")).toBe(false)
    expect(hasClosed("2026-11-30", "17:00", "2026-11-30 17:01")).toBe(true)
    expect(hasClosed("2026-11-30", "17:00", "2026-11-29 23:59")).toBe(false)
    expect(hasClosed("2026-11-30", "17:00", "2026-12-01 00:00")).toBe(true)
  })

  it("treats a camp with no time set as closing at the end of its closing day", () => {
    expect(hasClosed("2026-11-30", undefined, "2026-11-30 23:59")).toBe(false)
    expect(hasClosed("2026-11-30", undefined, "2026-12-01 00:00")).toBe(true)
    expect(closingMoment("2026-11-30", null)).toBe("2026-11-30 23:59")
  })

  it("reads the clock in Kenya, three hours ahead of UTC", () => {
    expect(kenyaNow(new Date("2026-11-30T14:00:00Z"))).toBe("2026-11-30 17:00")
    expect(kenyaNow(new Date("2026-11-30T21:01:00Z"))).toBe("2026-12-01 00:01")
  })
})
