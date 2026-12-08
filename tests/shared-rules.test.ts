import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { campRecord } from "@/lib/camp-data"
import { initialRoles, isFacilitatorTeam } from "@/lib/staff"
import {
  churchMaxChars,
  isEmail,
  mpesaCodeValid,
  nameMaxChars,
  cleanPhone,
  phoneCharactersValid,
  phoneError,
  phoneValid,
  nameValid,
  placeNameMaxChars,
  relationshipOptions,
} from "@/lib/validation"

// THE SHARED-RULES CONTRACT. The public site (campfearless-welcome, tests/shared-rules.test.ts) asserts exactly the same values.
// The two projects keep their own copy of these rules, so if one changes, its test fails and the other must be changed to match.
describe("shared rules (the same on the public site)", () => {
  it("accepts and rejects phone numbers the same way", () => {
    for (const ok of ["0712345678", "0112345678", "0712 345 678", "+254712345678"]) expect(phoneValid(ok)).toBe(true)
    for (const bad of ["", "0612345678", "071234567", "07123456789", "+255712345678", "abcdefghij"]) expect(phoneValid(bad)).toBe(false)
    expect(phoneError).toBe("Enter a 10-digit number starting with 07 or 01, or +254.")
  })

  it("accepts and rejects M-Pesa codes and emails the same way", () => {
    expect(mpesaCodeValid("UINKH7FJWL")).toBe(true)
    for (const bad of ["", "uinkh7fjwl", "UINKH7FJW", "UINKH7FJWLX", "UINKH7FJW!"]) expect(mpesaCodeValid(bad)).toBe(false)
    expect(isEmail("name@mavuno.org")).toBe(true)
    expect(isEmail("name@mavuno")).toBe(false)
  })

  it("uses the same text limits", () => {
    expect([nameMaxChars, churchMaxChars, placeNameMaxChars]).toEqual([30, 60, 40])
  })

  it("reads a phone typed with the country code as 07..., and allows only digits, spaces and a leading +", () => {
    for (const phone of ["0712345678", "0712 345 678", "+254 712 345 678", "254712345678", "0112345678"]) expect(phoneValid(phone)).toBe(true)
    expect(cleanPhone("+254 712 345 678")).toBe("0712345678")
    for (const phone of ["07123456789", "+0712345678", "07+12345678", "0812345678"]) expect(phoneValid(phone)).toBe(false)
    for (const typed of ["+254 712", "0712 345", ""]) expect(phoneCharactersValid(typed)).toBe(true)
    for (const typed of ["07a2", "07-12", "0712+3", "07123😊"]) expect(phoneCharactersValid(typed)).toBe(false)
  })

  it("accepts names in ordinary letters, including accents, apostrophes, hyphens and full stops", () => {
    for (const name of ["Jane", "Zoë", "Muñoz", "Ng'ang'a", "O’Brien", "Wanjiru-Kamau", "St. John", ""]) expect(nameValid(name)).toBe(true)
  })

  it("refuses numbers, symbols, emoji and fancy-font letters in a name", () => {
    for (const name of ["Jane2", "0722 345 678", "Jane!", "Jane 😊", "Jane ♥", "𝓙𝓪𝓷𝓮", "𝐉𝐚𝐧𝐞", "ｊａｎｅ", "Jane_Doe"]) expect(nameValid(name)).toBe(false)
  })

  it("offers the same emergency contact relationships everywhere, most chosen first and Other last", () => {
    expect(relationshipOptions).toEqual(["Parent", "Legal Guardian", "Sibling", "Campus lead", "Relative", "Other"])
  })

  it("has the same camp age limits", () => {
    expect([campRecord("MYF").ageMin, campRecord("MYF").ageMax]).toEqual([14, 18])
    expect([campRecord("MYA").ageMin, campRecord("MYA").ageMax]).toEqual([18, null])
  })

  it("has facilitator teams, which are the roles that can't sign in", () => {
    expect(initialRoles.filter(isFacilitatorTeam).map((role) => role.name)).toEqual(["Kitchen crew", "Security", "Media team", "Worship team"])
  })
})

// When the public site's folder sits next to this one, check the two copies against each other directly. (Skipped on a machine
// or in a build that only has this project.)
const welcome = path.resolve(import.meta.dirname, "../../welcome")
describe.skipIf(!existsSync(welcome))("the portal and the public site agree", () => {
  it("share one validation file, word for word", () => {
    expect(readFileSync(path.join(welcome, "lib/validation.ts"), "utf8")).toBe(readFileSync(path.resolve(import.meta.dirname, "../lib/validation.ts"), "utf8"))
  })

  it("keep the public site's demo campus list tidy (the live site reads the database)", async () => {
    const theirs = (await import(/* @vite-ignore */ path.join(welcome, "lib/campuses.ts"))) as { demoCampuses: string[] }
    expect(new Set(theirs.demoCampuses).size).toBe(theirs.demoCampuses.length)
    expect([...theirs.demoCampuses]).toEqual([...theirs.demoCampuses].sort((a, b) => a.localeCompare(b)))
    expect(theirs.demoCampuses).not.toContain("Invited")
  })

  it("offer the same camp ages and relationships", async () => {
    const theirs = (await import(/* @vite-ignore */ path.join(welcome, "lib/camps.ts"))) as {
      camps: { id: string; ageMin: number; ageMax: number | null; relationships: string[] }[]
      facilitatorTeams: string[]
    }
    for (const camp of theirs.camps) {
      const ours = campRecord(camp.id as "MYF" | "MYA")
      expect([camp.ageMin, camp.ageMax]).toEqual([ours.ageMin, ours.ageMax])
      expect(camp.relationships).toEqual(relationshipOptions)
    }
    expect(theirs.facilitatorTeams).toEqual(initialRoles.filter((role) => !role.canSignIn).map((role) => role.name))
  })
})
