import { describe, expect, it } from "vitest"

import {
  alikeColours,
  gapAcross,
  newTribeDraft,
  startingDrafts,
  tagNote,
  tagsChangedBy,
  tribeColourChoices,
  tribeSetupProblem,
  type TribeDraft,
} from "@/lib/tribes"

const draft = (name: string, colour: string): TribeDraft => ({ id: null, name, colour })

describe("checking tribes as they are typed", () => {
  const valid = [draft("Lions", "#dc2626"), draft("Eagles", "#2563eb")]

  it("accepts two named tribes with different colours", () => {
    expect(tribeSetupProblem(valid)).toBe("")
  })

  it("asks for at least two and at most six tribes", () => {
    expect(tribeSetupProblem([draft("Lions", "#dc2626")])).toMatch(/between 2 and 6/)
    const seven = Array.from({ length: 7 }, (_, index) => draft(`Tribe ${index}`, `#0000${index.toString(16).padStart(2, "0")}`))
    expect(tribeSetupProblem(seven)).toMatch(/between 2 and 6/)
  })

  it("refuses a missing name, a repeated name (whatever its case) and a repeated colour", () => {
    expect(tribeSetupProblem([draft("Lions", "#dc2626"), draft("  ", "#2563eb")])).toBe("Give every tribe a name.")
    expect(tribeSetupProblem([draft("Lions", "#dc2626"), draft("lions", "#2563eb")])).toBe("Two tribes have the same name.")
    expect(tribeSetupProblem([draft("Lions", "#dc2626"), draft("Eagles", "#DC2626")])).toBe("Two tribes have the same colour.")
  })
})

describe("colours", () => {
  it("warns about colours that are easy to mix up, and only those", () => {
    expect(alikeColours([draft("Red", "#dc2626"), draft("Also red", "#d92727")])).toEqual(["Red", "Also red"])
    expect(alikeColours([draft("Red", "#dc2626"), draft("Blue", "#2563eb")])).toBeNull()
  })

  it("starts an empty camp with the usual four blank tribes, each its own colour", () => {
    const drafts = startingDrafts()
    expect(drafts.map((draft) => draft.name)).toEqual(["", "", "", ""])
    expect(new Set(drafts.map((draft) => draft.colour)).size).toBe(4)
  })

  it("offers a new tribe the first colour nobody uses", () => {
    expect(newTribeDraft([draft("Lions", tribeColourChoices[0])]).colour).toBe(tribeColourChoices[1])
  })
})

describe("reading the standings", () => {
  it("measures how far apart the tribes are", () => {
    expect(gapAcross([10, 11, 10])).toBe(1)
    expect(gapAcross([])).toBe(0)
  })
})

describe("what the desk says after check-in", () => {
  it("names the tag to hand over, once per tribe", () => {
    expect(tagNote({ tribes: [{ name: "Lions" }, { name: "Lions" }] })).toBe("Hand over the Lions tag.")
    expect(tagNote({ tribes: [{ name: "Lions" }, { name: "Eagles" }] })).toBe("Hand over the Lions and Eagles tags.")
  })

  it("says nothing when no tribe was given", () => {
    expect(tagNote({ tribes: [] })).toBe("")
    expect(tagNote(null)).toBe("")
  })
})

describe("warning about tags already handed out", () => {
  const saved = (id: string, name: string, colour: string, arrived: number) => ({
    id,
    name,
    colour,
    girls: 3,
    boys: 3,
    arrived,
    younger: 3,
    older: 3,
    campuses: {},
  })
  const tribes = [saved("a", "Lions", "#dc2626", 4), saved("b", "Eagles", "#2563eb", 0)]

  it("counts the campers who hold a tag of a tribe that is renamed or recoloured", () => {
    const drafts = [
      { id: "a", name: "Lion Cubs", colour: "#dc2626" },
      { id: "b", name: "Eagles", colour: "#2563eb" },
    ]
    expect(tagsChangedBy(drafts, tribes)).toEqual({ campers: 4, tribes: ["Lions"] })
    expect(tagsChangedBy([{ id: "a", name: "Lions", colour: "#16a34a" }, drafts[1]], tribes)).toEqual({ campers: 4, tribes: ["Lions"] })
  })

  it("ignores a tribe nobody has arrived in, a tribe that only has spaces or capitals changed, and tribes that aren't saved yet", () => {
    expect(
      tagsChangedBy(
        [
          { id: "a", name: " Lions ", colour: "#DC2626" },
          { id: "b", name: "Hawks", colour: "#000000" },
          { id: null, name: "New", colour: "#111111" },
        ],
        tribes
      )
    ).toEqual({ campers: 0, tribes: [] })
  })
})
