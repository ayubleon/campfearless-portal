import { describe, expect, it } from "vitest"
import { alreadySmallBytes, formatSize, isAlreadySmall, posterMaxWidth, targetSize, worthKeeping } from "@/lib/compress-image"

describe("camp image compression rules", () => {
  it("scales a wide picture down to the maximum width and keeps its shape", () => {
    expect(targetSize(4800, 2700)).toEqual({ width: posterMaxWidth, height: 675 })
    expect(targetSize(2400, 1600)).toEqual({ width: posterMaxWidth, height: 800 })
  })
  it("never scales a picture up", () => {
    expect(targetSize(800, 450)).toEqual({ width: 800, height: 450 })
    expect(targetSize(posterMaxWidth, 600)).toEqual({ width: posterMaxWidth, height: 600 })
  })
  it("leaves a picture that is already small and narrow as it is", () => {
    expect(isAlreadySmall(alreadySmallBytes, posterMaxWidth)).toBe(true)
    expect(isAlreadySmall(alreadySmallBytes + 1, 800)).toBe(false)
    expect(isAlreadySmall(50_000, posterMaxWidth + 1)).toBe(false)
  })
  it("keeps the compressed picture only when it is smaller", () => {
    expect(worthKeeping(4_000_000, 130_000)).toBe(true)
    expect(worthKeeping(100_000, 100_000)).toBe(false)
    expect(worthKeeping(100_000, 150_000)).toBe(false)
  })
  it("writes sizes in KB or MB", () => {
    expect(formatSize(130_000)).toBe("127 KB")
    expect(formatSize(4_400_000)).toBe("4.2 MB")
    expect(formatSize(10)).toBe("1 KB")
  })
})
