import { describe, expect, it } from "vitest"
import { cacheFor, isFresh } from "@/lib/page-cache"

describe("page cache freshness", () => {
  it("is fresh inside the window and stale at or after it", () => {
    expect(isFresh({ at: 1_000, value: 1 }, 1_000 + cacheFor - 1)).toBe(true)
    expect(isFresh({ at: 1_000, value: 1 }, 1_000 + cacheFor)).toBe(false)
  })
  it("treats nothing stored, or a time in the future, as stale", () => {
    expect(isFresh(null, 5)).toBe(false)
    expect(isFresh({ at: 10_000, value: 1 }, 5)).toBe(false)
  })
})

describe("page cache version", () => {
  it("keeps an old copy only while the database says the version is the same", async () => {
    const { sameVersion } = await import("@/lib/page-cache")
    expect(sameVersion({ at: 1, value: 1, version: "10" }, "10")).toBe(true)
    expect(sameVersion({ at: 1, value: 1, version: "10" }, "11")).toBe(false)
  })
  it("never reuses a copy with no version, or when the database could not say", async () => {
    const { sameVersion } = await import("@/lib/page-cache")
    expect(sameVersion({ at: 1, value: 1 }, "10")).toBe(false)
    expect(sameVersion({ at: 1, value: 1, version: null }, null)).toBe(false)
    expect(sameVersion({ at: 1, value: 1, version: "10" }, null)).toBe(false)
    expect(sameVersion(null, "10")).toBe(false)
  })
})
