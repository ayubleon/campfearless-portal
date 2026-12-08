import { describe, expect, it } from "vitest"

import { checkEvery, fallbackEvery, idleAfter, isIdle, minGapBetweenDownloads, shouldDownload, waitBeforeDownload } from "@/lib/live-refresh"

describe("shouldDownload", () => {
  it("downloads when the version has changed, and not when it has not", () => {
    expect(shouldDownload({ version: "42", lastVersion: "41", sinceLastDownload: minGapBetweenDownloads })).toBe(true)
    expect(shouldDownload({ version: "42", lastVersion: "42", sinceLastDownload: 999_999 })).toBe(false)
  })
  it("holds a change back until the minimum gap since the last download has passed", () => {
    expect(shouldDownload({ version: "42", lastVersion: "41", sinceLastDownload: minGapBetweenDownloads - 1 })).toBe(false)
  })
  it("downloads the first time, when there is no version to compare with yet", () => {
    expect(shouldDownload({ version: "42", lastVersion: null, sinceLastDownload: 0 })).toBe(true)
  })
  it("falls back to a timer when the database cannot give a version", () => {
    expect(shouldDownload({ version: null, lastVersion: "41", sinceLastDownload: fallbackEvery - 1 })).toBe(false)
    expect(shouldDownload({ version: null, lastVersion: "41", sinceLastDownload: fallbackEvery })).toBe(true)
    expect(shouldDownload({ version: null, lastVersion: null, sinceLastDownload: fallbackEvery })).toBe(true)
  })
})

describe("isIdle", () => {
  it("is idle only after the limit has passed without activity", () => {
    expect(isIdle(1_000, 1_000 + idleAfter - 1)).toBe(false)
    expect(isIdle(1_000, 1_000 + idleAfter)).toBe(true)
  })
  it("checks more often than it falls back, and falls back more often than it idles", () => {
    expect(checkEvery).toBeLessThan(fallbackEvery)
    expect(fallbackEvery).toBeLessThan(idleAfter)
  })
})

describe("waitBeforeDownload", () => {
  it("waits for the rest of the gap, and not at all once the gap has passed", () => {
    expect(waitBeforeDownload(0)).toBe(minGapBetweenDownloads)
    expect(waitBeforeDownload(minGapBetweenDownloads - 5_000)).toBe(5_000)
    expect(waitBeforeDownload(minGapBetweenDownloads)).toBe(0)
    expect(waitBeforeDownload(minGapBetweenDownloads * 3)).toBe(0)
  })
  it("is not shorter than the time between checks, so a held-back change is picked up by the next check", () => {
    expect(minGapBetweenDownloads).toBeGreaterThanOrEqual(checkEvery)
  })
})
