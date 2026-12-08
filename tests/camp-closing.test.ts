import { afterEach, describe, expect, it } from "vitest"

import { attendanceLocked, campClosedFor, canCloseCamp, closedCampIds, shownStatus } from "@/lib/camp-closing"
import { campRecord, setCampClosed, setCampRuns } from "@/lib/camp-data"

// What the portal knows about a camp a Super admin has closed: who it is closed for, what the roster calls someone who never came, and who may still change attendance.
afterEach(() => {
  setCampClosed("MYF", false)
  setCampClosed("MYA", false)
  setCampRuns("MYF", true)
  setCampRuns("MYA", true)
})

describe("a closed camp", () => {
  it("is closed for the people serving it, and not for the other camp", () => {
    setCampClosed("MYF", true)

    expect(campClosedFor("MYF")).toBe(true)
    expect(campClosedFor("MYA")).toBe(false)
    expect(closedCampIds()).toEqual(["MYF"])
  })

  it("is closed for a facilitator serving both camps only once every camp that runs has closed", () => {
    setCampClosed("MYF", true)
    expect(campClosedFor("Both")).toBe(false)

    setCampClosed("MYA", true)
    expect(campClosedFor("Both")).toBe(true)
  })

  it("does not wait for a camp the edition does not run", () => {
    setCampRuns("MYA", false)
    setCampClosed("MYF", true)

    expect(campClosedFor("Both")).toBe(true)
    expect(closedCampIds()).toEqual(["MYF"])
    expect(campRecord("MYA").campClosed).toBe(false)
  })

  it("calls someone who never checked in a no-show, and leaves everyone else's status alone", () => {
    setCampClosed("MYF", true)

    expect(shownStatus("Registered", "MYF")).toBe("No-show")
    expect(shownStatus("Checked out", "MYF")).toBe("Checked out")
    expect(shownStatus("Registered", "MYA")).toBe("Registered")
  })

  it("locks attendance for everyone but a Super admin", () => {
    setCampClosed("MYF", true)

    expect(attendanceLocked("MYF", false)).toBe(true)
    expect(attendanceLocked("MYF", true)).toBe(false)
    expect(attendanceLocked("MYA", false)).toBe(false)
  })
})

describe("when a camp can be closed", () => {
  const lastDay = new Date(2026, 11, 6)

  it("is not before the camp's last day, Kenya time", () => {
    expect(canCloseCamp(lastDay, "2026-12-05 23:59")).toBe(false)
  })

  it("is from the last day, and stays so afterwards", () => {
    expect(canCloseCamp(lastDay, "2026-12-06 00:00")).toBe(true)
    expect(canCloseCamp(lastDay, "2026-12-09 10:30")).toBe(true)
  })

  it("is not while the camp has no end date", () => {
    expect(canCloseCamp(null, "2026-12-09 10:30")).toBe(false)
  })
})
