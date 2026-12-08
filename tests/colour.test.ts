import { describe, expect, it } from "vitest"

import { hexToHsv, hsvToHex, isHexColour } from "@/lib/colour"

describe("colour maths", () => {
  it("turns a colour into hue, saturation and brightness and back to the same colour", () => {
    for (const hex of ["#dc2626", "#2563eb", "#16a34a", "#f59e0b", "#7c3aed", "#ffffff", "#000000", "#808080"]) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex)
    }
  })

  it("knows the main hues", () => {
    expect(hexToHsv("#ff0000").hue).toBe(0)
    expect(hexToHsv("#00ff00").hue).toBe(120)
    expect(hexToHsv("#0000ff").hue).toBe(240)
  })

  it("reaches white, black and the full colour at the corners of the square", () => {
    expect(hsvToHex({ hue: 200, saturation: 0, brightness: 1 })).toBe("#ffffff")
    expect(hsvToHex({ hue: 200, saturation: 1, brightness: 0 })).toBe("#000000")
    expect(hsvToHex({ hue: 0, saturation: 1, brightness: 1 })).toBe("#ff0000")
  })

  it("accepts only six-digit hex colours", () => {
    expect(isHexColour("#DC2626")).toBe(true)
    expect(isHexColour("#dc26")).toBe(false)
    expect(isHexColour("red")).toBe(false)
  })
})
