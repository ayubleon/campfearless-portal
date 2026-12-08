import { describe, expect, it } from "vitest"

import { posterProblem, posterShapeOk, posterSizeOk } from "@/lib/poster-image"

describe("poster image rules", () => {
  it("accepts the poster's own size and anything in the same shape", () => {
    expect(posterShapeOk(1071, 1521)).toBe(true)
    expect(posterShapeOk(2142, 3042)).toBe(true)
    expect(posterProblem(1071, 1521)).toBe("")
    expect(posterProblem(1200, 1704)).toBe("")
  })

  it("rejects landscape, square and slightly wrong shapes", () => {
    expect(posterShapeOk(1521, 1071)).toBe(false)
    expect(posterShapeOk(1080, 1080)).toBe(false)
    expect(posterShapeOk(1080, 1920)).toBe(false) // a phone-story shape, too tall
    expect(posterProblem(1080, 1920)).toContain("1080 x 1920")
  })

  it("rejects a picture that would be soft when posted", () => {
    expect(posterSizeOk(1070)).toBe(false)
    expect(posterProblem(535, 760)).toContain("535 pixels wide")
  })

  it("never accepts an empty size", () => {
    expect(posterShapeOk(0, 0)).toBe(false)
  })
})

import { samplePosterDays } from "@/lib/poster-image"

describe("sample poster days", () => {
  const day = (date: Date) => date.getDate()
  it("is always three days in a row inside the camp", () => {
    for (const random of [0, 0.3, 0.99]) {
      const { start, end } = samplePosterDays(new Date(2026, 11, 1), new Date(2026, 11, 6), () => random)
      expect(day(end) - day(start)).toBe(2)
      expect(start >= new Date(2026, 11, 1)).toBe(true)
      expect(end <= new Date(2026, 11, 6)).toBe(true)
    }
  })
  it("starts on the first day when the camp is short or has no dates", () => {
    expect(day(samplePosterDays(new Date(2026, 11, 1), new Date(2026, 11, 2), () => 0.9).start)).toBe(1)
    expect(day(samplePosterDays(null, null, () => 0.9).start)).toBe(1)
  })
  it("crosses a month end cleanly", () => {
    const { start, end } = samplePosterDays(new Date(2026, 10, 29), new Date(2026, 11, 3), () => 0.99)
    expect(end.getTime() - start.getTime()).toBe(2 * 86400000)
  })
})

import { posterHeight, posterWidth, posterZones, replacedPosterPath } from "@/lib/poster-image"

describe("poster zones", () => {
  it("all sit inside the poster and don't overlap each other", () => {
    for (const zone of posterZones) {
      expect(zone.x).toBeGreaterThanOrEqual(0)
      expect(zone.y).toBeGreaterThanOrEqual(0)
      expect(zone.x + zone.width).toBeLessThanOrEqual(posterWidth)
      expect(zone.y + zone.height).toBeLessThanOrEqual(posterHeight)
    }
    for (const [i, a] of posterZones.entries())
      for (const b of posterZones.slice(i + 1)) {
        const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y
        expect(apart, `${a.id} and ${b.id}`).toBe(true)
      }
  })
})

describe("replaced poster path", () => {
  const base = "https://abc.supabase.co/storage/v1/object/public/camp-images/"
  it("removes only an earlier poster upload", () => {
    expect(replacedPosterPath(`${base}poster/1-abc.webp`, `${base}poster/2-def.webp`)).toBe("poster/1-abc.webp")
  })
  it("keeps the built-in poster, camp images and the file being kept", () => {
    expect(replacedPosterPath("", `${base}poster/2-def.webp`)).toBeNull()
    expect(replacedPosterPath(`${base}myf/1-abc.webp`, "")).toBeNull()
    expect(replacedPosterPath(`${base}poster/1-abc.webp`, `${base}poster/1-abc.webp`)).toBeNull()
  })
})
