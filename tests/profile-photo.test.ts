import { describe, expect, it } from "vitest"
import { avatarPath, maxPickBytes, photoProblem, squareCrop } from "@/lib/profile-photo"

describe("profile photo rules", () => {
  it("crops the centred square from a wide or a tall picture", () => {
    expect(squareCrop(4000, 3000)).toEqual({ sx: 500, sy: 0, side: 3000 })
    expect(squareCrop(3000, 4000)).toEqual({ sx: 0, sy: 500, side: 3000 })
    expect(squareCrop(800, 800)).toEqual({ sx: 0, sy: 0, side: 800 })
  })
  it("keeps every photo inside the person's own folder, with a new name each time", () => {
    expect(avatarPath("u1", 1700000000000, "image/webp")).toBe("u1/avatar-1700000000000.webp")
    expect(avatarPath("u1", 1700000000000, "image/jpeg")).toBe("u1/avatar-1700000000000.jpg")
    expect(avatarPath("u1", 1, "image/webp")).not.toBe(avatarPath("u1", 2, "image/webp"))
  })
  it("accepts pictures and refuses other files or huge ones", () => {
    expect(photoProblem({ type: "image/jpeg", size: 3 * 1024 * 1024 })).toBeNull()
    expect(photoProblem({ type: "application/pdf", size: 1000 })).toMatch(/PNG, JPG or WebP/)
    expect(photoProblem({ type: "image/svg+xml", size: 1000 })).not.toBeNull() // SVG can carry scripts
    expect(photoProblem({ type: "image/png", size: maxPickBytes + 1 })).toMatch(/10 MB/)
  })
})
