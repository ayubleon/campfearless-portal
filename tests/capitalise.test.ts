import { describe, expect, it } from "vitest"

import { capitaliseSentences } from "@/lib/format"

describe("capitaliseSentences", () => {
  it("capitalises the first letter", () => expect(capitaliseSentences("asthmatic")).toBe("Asthmatic"))
  it("capitalises after a full stop, question or exclamation mark", () =>
    expect(capitaliseSentences("asthma. needs inhaler! ok? yes")).toBe("Asthma. Needs inhaler! Ok? Yes"))
  it("skips leading spaces and leaves the rest alone", () => expect(capitaliseSentences("  type 1 diabetes, insulin")).toBe("  Type 1 diabetes, insulin"))
  it("keeps text that already starts with a capital, a number or nothing", () => {
    expect(capitaliseSentences("Epilepsy")).toBe("Epilepsy")
    expect(capitaliseSentences("1 inhaler")).toBe("1 inhaler")
    expect(capitaliseSentences("")).toBe("")
  })
})
