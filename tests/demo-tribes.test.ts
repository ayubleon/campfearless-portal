import { beforeEach, describe, expect, it } from "vitest"

import { currentEditionIds } from "@/lib/editions"
import { demoDismissRemoval, demoMove, demoPlan, demoRemoveTribe, demoTribesState, demoUndoRemoval, seedDemoTribes } from "@/lib/demo/demo-tribes"
import type { Camper } from "@/lib/records"

// The demo's own tribe engine (no database behind it) must behave like the real one, because it is what people click through to learn the screen.
const sampleCamper = (index: number, status: Camper["status"]): Camper =>
  ({
    id: `c${index}`,
    editionId: currentEditionIds[0],
    camp: "MYF",
    firstName: `Camper${String(index).padStart(2, "0")}`,
    lastName: "Test",
    gender: index % 2 === 0 ? "Female" : "Male",
    campus: ["Karen", "Juja", "Kiambio"][index % 3],
    age: 14 + (index % 4),
    status,
    contact: { firstName: "P", lastName: "P", phone: `07${index}`, relationship: "Parent" },
    tribeId: null,
    tribe: null,
    tribeColour: null,
  }) as unknown as Camper

let campers: Camper[]
const myf = () => demoTribesState(["MYF"]).camps[0]
const tribeNamed = (name: string) => myf().tribes.find((tribe) => tribe.name === name)!
const sizes = () => myf().tribes.map((tribe) => tribe.girls + tribe.boys)

beforeEach(() => {
  campers = Array.from({ length: 24 }, (_, index) => sampleCamper(index, index % 3 === 0 ? "Checked in" : "Registered"))
  seedDemoTribes(campers)
  demoPlan("MYF", true)
})

describe("removing a tribe in the demo", () => {
  it("spreads its campers over the others, evenly, and says who has arrived", () => {
    const red = tribeNamed("Team Red")
    const inside = campers.filter((camper) => camper.tribeId === red.id)
    const answer = demoRemoveTribe(red.id, true)
    expect(answer.moved).toHaveLength(inside.length)
    expect(answer.arrivedCount).toBe(inside.filter((camper) => camper.status !== "Registered").length)
    expect(myf().tribes.map((tribe) => tribe.name)).not.toContain("Team Red")
    expect(Math.max(...sizes()) - Math.min(...sizes())).toBeLessThanOrEqual(1)
    expect(campers.every((camper) => camper.tribeId !== red.id)).toBe(true)
  })

  it("changes nothing when only previewing", () => {
    const before = campers.map((camper) => camper.tribeId)
    const answer = demoRemoveTribe(tribeNamed("Team Red").id, false)
    expect(answer.applied).toBe(false)
    expect(campers.map((camper) => camper.tribeId)).toEqual(before)
    expect(myf().tribes).toHaveLength(4)
    expect(myf().removals).toHaveLength(0)
  })

  it("keeps a note of the removal with the campers who have arrived", () => {
    const answer = demoRemoveTribe(tribeNamed("Team Green").id, true)
    const [note] = myf().removals
    expect(note).toMatchObject({ id: answer.removalId, removed: "Team Green", moved: answer.moved.length })
    expect(note.swaps).toHaveLength(answer.arrivedCount)
  })

  it("refuses to go below two tribes, and an unknown tribe", () => {
    for (const name of ["Team Red", "Team Green"]) demoRemoveTribe(tribeNamed(name).id, true)
    expect(() => demoRemoveTribe(tribeNamed("Team Blue").id, true)).toThrow(/at least 2 tribes/)
    expect(() => demoRemoveTribe("nope", true)).toThrow(/wasn't found/)
  })
})

describe("undoing and dismissing in the demo", () => {
  it("brings the tribe back in its place with its campers, and takes the note away", () => {
    const green = tribeNamed("Team Green")
    const insideBefore = campers.filter((camper) => camper.tribeId === green.id).map((camper) => camper.id)
    const { removalId } = demoRemoveTribe(green.id, true)
    const result = demoUndoRemoval(removalId!)
    expect(result).toMatchObject({ restored: insideBefore.length, notRestored: 0 })
    expect(myf().tribes.map((tribe) => tribe.name)).toEqual(["Team Red", "Team Green", "Team Blue", "Team Yellow"])
    expect(
      campers
        .filter((camper) => camper.tribeId === green.id)
        .map((camper) => camper.id)
        .sort()
    ).toEqual(insideBefore.sort())
    expect(myf().removals).toHaveLength(0)
  })

  it("leaves a camper who was moved by hand after the removal where they are", () => {
    const { removalId, moved } = demoRemoveTribe(tribeNamed("Team Green").id, true)
    demoMove(moved[0].attendeeId, tribeNamed("Team Yellow").id)
    expect(demoUndoRemoval(removalId!)).toMatchObject({ notRestored: 1 })
    expect(campers.find((camper) => camper.id === moved[0].attendeeId)?.tribe).toBe("Team Yellow")
  })

  it("can't be undone twice, or after it is dismissed", () => {
    const first = demoRemoveTribe(tribeNamed("Team Red").id, true)
    demoUndoRemoval(first.removalId!)
    expect(() => demoUndoRemoval(first.removalId!)).toThrow(/can no longer be undone/)
    const second = demoRemoveTribe(tribeNamed("Team Red").id, true)
    demoDismissRemoval(second.removalId!)
    expect(() => demoUndoRemoval(second.removalId!)).toThrow(/can no longer be undone/)
  })
})
