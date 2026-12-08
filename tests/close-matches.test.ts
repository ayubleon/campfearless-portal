import { describe, expect, it } from "vitest"

import { closeMatchSlips, searchWithCloseMatches } from "@/lib/search-match"

// A name typed with a slip still finds the person, but only close names: short names allow one wrong letter, longer ones two, a swap of
// two neighbouring letters is one slip, and numbers are never guessed at.
describe("close matches on a name", () => {
  it.each([
    ["Faith Mutsio", "Faith Mutiso", 1],
    ["Fath Mutiso", "Faith Mutiso", 1],
    ["Cheruyot", "Amani Cheruiyot", 1],
    ["Cheruy", "Amani Cheruiyot", 1],
    ["Mray", "Mary Wanjiku", 1],
    ["Wanjiko", "Mary Wanjiku", 1],
    ["Agnes Wairmu", "Agnes Wairimu", 1],
    ["Wairimu Agnis", "Agnes Wairimu", 1],
    ["Chepkoch", "Alex Chepkoech", 1],
    ["Chepkeoch", "Alex Chepkoech", 1],
  ])("%s finds %s", (typed, name, slips) => {
    expect(closeMatchSlips(typed, [name])).toBe(slips)
  })

  it.each([
    ["Ann", "Ian Otieno"],
    ["Faith Kamau", "Faith Mutiso"],
    ["Ma", "Mo Kim"],
    ["0711", "Mary"],
  ])("%s does not find %s", (typed, name) => {
    expect(closeMatchSlips(typed, [name])).toBeNull()
  })

  it("only guesses when nothing matches exactly, closest first", () => {
    const people = ["Faith Mutua", "Faith Mutiso", "Grace Muthoni", "Mary Wanjiku", "Mark Kamau"]
    const exactly = (typed: string) => (name: string) => name.toLowerCase().includes(typed.toLowerCase())
    const typo = searchWithCloseMatches(people, "Faith Mutso", exactly("Faith Mutso"), (name) => [name])
    expect(typo.found).toEqual([])
    expect(typo.close).toEqual(["Faith Mutiso", "Faith Mutua"])
    // Someone called Mary is there, so Mark (one letter off) is not offered.
    expect(searchWithCloseMatches(people, "Mary", exactly("Mary"), (name) => [name])).toEqual({ found: ["Mary Wanjiku"], close: [] })
  })
})
