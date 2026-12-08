import { describe, expect, it } from "vitest"

import { codeConcerns } from "@/lib/mpesa-code"

describe("codeConcerns", () => {
  it("leaves codes that look like real M-Pesa codes alone", () => {
    for (const code of ["UINKH7FJWL", "UJURQBCF40", "UJT9T001KQ", "UJVO00RUBE", "NLJ7RT61SV", "SGL1HW7IQM"]) expect(codeConcerns(code)).toEqual([])
  })
  it("flags keyboard rows and alphabet runs, forwards and backwards", () => {
    expect(codeConcerns("QWERTYUIOP").join()).toMatch(/in a row/)
    expect(codeConcerns("POIUYTREWQ").join()).toMatch(/in a row/)
    expect(codeConcerns("ABCDEFGHIJ").join()).toMatch(/in a row/)
    expect(codeConcerns("1234567890").join()).toMatch(/in a row/)
  })
  it("flags repeated characters", () => {
    expect(codeConcerns("AAAAAAAAAA").join()).toMatch(/repeated/)
    expect(codeConcerns("A1A1A1A1A1").join()).toMatch(/repeated/) // only two different characters
  })
  it("flags a code with no numbers, or only numbers", () => {
    expect(codeConcerns("BAKKSIHANK")).toContain("No numbers at all")
    expect(codeConcerns("1357902468")).toContain("Only numbers")
  })
  it("flags numbers-then-letters blocks and a date-like start", () => {
    const reasons = codeConcerns("161126TOPA")
    expect(reasons).toContain("Numbers then letters in blocks, not mixed through")
    expect(reasons).toContain("Starts like a date")
    expect(codeConcerns("ABCXY12345").join()).toMatch(/blocks/)
  })
  it("flags a code that starts with a number but is not date-like", () => {
    expect(codeConcerns("9KNOWLEON0").join()).toMatch(/Starts with a number/)
  })
  it("flags test words", () => {
    expect(codeConcerns("ZZTESTTS02").join()).toMatch(/test or fake/)
    expect(codeConcerns("MYFAKE1234").join()).toMatch(/test or fake/)
  })
  it("flags a code almost the same as another, but not a different one or itself", () => {
    expect(codeConcerns("QWERTYUIOI", ["QWERTYUIOP"]).join()).toMatch(/Almost the same as QWERTYUIOP/)
    expect(codeConcerns("UINKH7FJWL", ["UINKH7FJWM"])).toEqual(["Almost the same as UINKH7FJWM"])
    expect(codeConcerns("UINKH7FJWL", ["UJURQBCF40", "UINKH7FJWL"])).toEqual([])
    expect(codeConcerns("FAC1JD2026", ["FAC5JO2026"])).toEqual([]) // two characters differ: a different code
  })
  it("ignores case, spaces and an empty code", () => {
    expect(codeConcerns(" uinkh7fjwl ")).toEqual([])
    expect(codeConcerns("")).toEqual([])
  })
})
