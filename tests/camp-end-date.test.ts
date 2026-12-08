import { describe, expect, it } from "vitest"

import { lastCampEndDate, type CampDates } from "@/lib/camp-end-date"

const camp = (campEnd: string | null, changes: Partial<CampDates> = {}): CampDates => ({ editionId: "edition-2026", campEnd, runs: true, ...changes })

describe("the date the last camp ends", () => {
  it("is the later end date of the camps that run", () => {
    expect(lastCampEndDate([camp("2026-11-24"), camp("2026-11-27")])).toBe("2026-11-27")
  })

  it("ignores a camp that does not run this year", () => {
    expect(lastCampEndDate([camp("2026-11-24"), camp("2026-12-30", { runs: false })])).toBe("2026-11-24")
  })

  it("ignores a camp that is not part of the open edition", () => {
    expect(lastCampEndDate([camp("2026-11-24"), camp(null, { editionId: null, runs: null })])).toBe("2026-11-24")
  })

  it("is unknown while a running camp has no end date, so camp is never called over too early", () => {
    expect(lastCampEndDate([camp("2026-11-24"), camp(null)])).toBeNull()
  })

  it("is unknown when no camp runs", () => {
    expect(lastCampEndDate([])).toBeNull()
    expect(lastCampEndDate([camp("2026-11-24", { runs: false })])).toBeNull()
  })
})
