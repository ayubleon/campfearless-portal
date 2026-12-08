import { describe, expect, it } from "vitest"

import { matchesSearch } from "@/lib/search-match"

// A person as the roster sees them: their name and M-Pesa code as text, and their own and their emergency contact's phone numbers.
const finds = (query: string, name = "Mary Wanjiku Kamau", phones = ["0711599638", "0722000111"], code = "RTP9X2LM4A") =>
  matchesSearch(query, [name, code], phones)

describe("finding a person by name", () => {
  it("finds a camper with a middle name by first name and surname", () => {
    expect(finds("Mary Kamau")).toBe(true)
  })
  it("finds them with the names in any order, any case, and stray spaces", () => {
    expect(finds("kamau  MARY")).toBe(true)
    expect(finds("  wanjiku ")).toBe(true)
  })
  it("ignores accents and a phone keyboard's curly apostrophe", () => {
    expect(finds("Zoe", "Zoë Achieng")).toBe(true)
    expect(finds("O’Neil", "Sean O'Neil")).toBe(true)
  })
  it("needs every word typed to match", () => {
    expect(finds("Mary Otieno")).toBe(false)
  })
})

describe("finding a person by phone number or M-Pesa code", () => {
  it("finds the number however it is written", () => {
    expect(finds("0711 599 638")).toBe(true)
    expect(finds("+254 711 599 638")).toBe(true)
    expect(finds("254711599638")).toBe(true)
    expect(finds("599638")).toBe(true)
  })
  it("finds them by their emergency contact's number too", () => {
    expect(finds("0722 000 111")).toBe(true)
  })
  it("finds a name and a number typed together", () => {
    expect(finds("Mary 0711599638")).toBe(true)
  })
  it("finds the M-Pesa code in any case", () => {
    expect(finds("rtp9x2")).toBe(true)
  })
  it("does not match a number nobody has", () => {
    expect(finds("0733 444 555")).toBe(false)
  })
})

describe("an empty search", () => {
  it("shows everyone", () => {
    expect(finds("   ")).toBe(true)
  })
})
