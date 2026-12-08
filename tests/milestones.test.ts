import { describe, expect, it } from "vitest"

import { markedSeen, pendingMilestone } from "@/lib/milestones"

describe("registration milestones", () => {
  it("shows nothing below 100", () => {
    expect(pendingMilestone(0, [])).toBeNull()
    expect(pendingMilestone(99, [])).toBeNull()
  })

  it("shows a milestone once it is reached and not yet seen", () => {
    expect(pendingMilestone(100, [])).toBe(100)
    expect(pendingMilestone(250, [])).toBe(100)
    expect(pendingMilestone(300, [100])).toBe(300)
  })

  it("does not show a milestone again once it has been seen", () => {
    expect(pendingMilestone(150, [100])).toBeNull()
    expect(pendingMilestone(520, [100, 300, 500])).toBeNull()
    expect(pendingMilestone(1200, [100, 300, 500])).toBe(1000)
  })

  it("shows only the highest one when several were passed, and marks the lower ones as seen", () => {
    expect(pendingMilestone(520, [])).toBe(500)
    expect(markedSeen(520, [])).toEqual([100, 300, 500])
    expect(pendingMilestone(520, markedSeen(520, []))).toBeNull()
  })

  it("keeps what was already seen when marking", () => {
    expect(markedSeen(120, [100])).toEqual([100])
    expect(markedSeen(320, [100])).toEqual([100, 300])
  })
})
