// DEMO ONLY. Tribes for the demo portal, which has no database to place campers: this does the placing in the browser, with the same rules as the real
// one (supabase/migrations/0063_tribes.sql), so the demo shows how Tribes looks in the days before camp and at check-in. It is filled in as the sample
// records are built, and nothing here runs in the live portal.
import * as React from "react"

import { ApiError } from "@/lib/api"
import type { CampId } from "@/lib/camp-data"
import { currentEditionIds } from "@/lib/editions"
import type { Camper } from "@/lib/records"
import {
  maxTribes,
  minTribes,
  type CampTribes,
  type MovedCamper,
  type TribeDraft,
  type TribePlan,
  type TribeRemoval,
  type TribesState,
  type TribeStanding,
  type TribeUndo,
} from "@/lib/tribes"

type DemoTribe = { id: string; name: string; colour: string }
// A removed tribe as the demo keeps it: enough to bring it back where it was, with the campers who were moved out and whether each was placed there by hand.
type DemoRemoval = { id: string; camp: CampId; tribe: DemoTribe; position: number; moves: (MovedCamper & { wasPinned: boolean })[] }
export type DemoSettings = { spreadCampuses: boolean; spreadSiblings: boolean }

const teamsFor = (camp: CampId): DemoTribe[] => [
  { id: `demo-${camp}-1`, name: "Team Red", colour: "#dc2626" },
  { id: `demo-${camp}-2`, name: "Team Green", colour: "#16a34a" },
  { id: `demo-${camp}-3`, name: "Team Blue", colour: "#2563eb" },
  { id: `demo-${camp}-4`, name: "Team Yellow", colour: "#eab308" },
]
const startingTribes: Record<CampId, DemoTribe[]> = { MYF: teamsFor("MYF"), MYA: teamsFor("MYA") }
// Campers who registered last and have not arrived are left without a tribe at the start, so the demo shows a plan with something to do.
const latecomersPerCamp = 6

let roster: Camper[] = []
let tribesByCamp: Record<CampId, DemoTribe[]> = { MYF: [], MYA: [] }
const settingsByCamp: Record<CampId, DemoSettings> = {
  MYF: { spreadCampuses: true, spreadSiblings: true },
  MYA: { spreadCampuses: true, spreadSiblings: true },
}
const movedByHand = new Set<string>()
let removals: DemoRemoval[] = []
let removalNumber = 0
let newTribeNumber = 0
let version = 0
const listeners = new Set<() => void>()

const changed = () => {
  version += 1
  listeners.forEach((listener) => listener())
}
// Lets a screen show tribe changes made in the demo: it re-renders when the version moves.
export const useDemoTribesVersion = () =>
  React.useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    () => version,
    () => version
  )

const isOpenEdition = (camper: Camper) => currentEditionIds.includes(camper.editionId)
const campersOf = (camp: CampId) => roster.filter((camper) => camper.camp === camp && isOpenEdition(camper))
const tribesOf = (camp: CampId) => tribesByCamp[camp]

// One year above the camp's middle age: campers from this age count as the older half (the real database does the same).
function olderFrom(camp: CampId): number | null {
  const ages = campersOf(camp)
    .map((camper) => camper.age)
    .sort((a, b) => a - b)
  return ages.length === 0 ? null : ages[Math.ceil(ages.length / 2) - 1] + 1
}
const bandOf = (age: number, from: number | null) => (from === null || age < from ? 0 : 1)

function giveTribe(camper: Camper, tribe: DemoTribe | null) {
  camper.tribeId = tribe?.id ?? null
  camper.tribe = tribe?.name ?? null
  camper.tribeColour = tribe?.colour ?? null
}

// Of the camp's tribes with the fewest campers of this gender, the one with the fewest from the same family, then campus, then age half, then overall.
function chooseTribe(camper: Camper): DemoTribe | null {
  const tribes = tribesOf(camper.camp)
  if (tribes.length === 0) return null
  const { spreadCampuses, spreadSiblings } = settingsByCamp[camper.camp]
  const from = olderFrom(camper.camp)
  const placed = campersOf(camper.camp).filter((other) => other.tribeId && other.id !== camper.id)
  const standing = tribes.map((tribe, position) => {
    const members = placed.filter((other) => other.tribeId === tribe.id)
    return {
      tribe,
      position,
      sameGender: members.filter((other) => other.gender === camper.gender).length,
      sameFamily: members.filter((other) => other.contact.phone === camper.contact.phone).length,
      sameCampus: members.filter((other) => other.campus === camper.campus).length,
      sameBand: members.filter((other) => bandOf(other.age, from) === bandOf(camper.age, from)).length,
      everyone: members.length,
    }
  })
  const fewestOfGender = Math.min(...standing.map((entry) => entry.sameGender))
  const [best] = standing
    .filter((entry) => entry.sameGender === fewestOfGender)
    .sort(
      (a, b) =>
        (spreadSiblings ? a.sameFamily - b.sameFamily : 0) ||
        (spreadCampuses ? a.sameCampus - b.sameCampus : 0) ||
        a.sameBand - b.sameBand ||
        a.everyone - b.everyone ||
        a.position - b.position
    )
  return best.tribe
}

// Called once when the sample records are built.
export function seedDemoTribes(sampleCampers: Camper[]) {
  roster = sampleCampers
  removals = []
  tribesByCamp = { MYF: [...startingTribes.MYF], MYA: [...startingTribes.MYA] }
  for (const camp of ["MYF", "MYA"] as CampId[]) {
    const waiting = campersOf(camp).filter((camper) => camper.status === "Registered")
    const latecomers = new Set(waiting.slice(-latecomersPerCamp))
    for (const camper of campersOf(camp)) if (!latecomers.has(camper)) giveTribe(camper, chooseTribe(camper))
  }
}

function standingsOf(camp: CampId): TribeStanding[] {
  const from = olderFrom(camp)
  return tribesOf(camp).map((tribe) => {
    const members = campersOf(camp).filter((camper) => camper.tribeId === tribe.id)
    const campuses: Record<string, number> = {}
    for (const member of members) campuses[member.campus] = (campuses[member.campus] ?? 0) + 1
    return {
      ...tribe,
      girls: members.filter((member) => member.gender === "Female").length,
      boys: members.filter((member) => member.gender === "Male").length,
      arrived: members.filter((member) => member.status !== "Registered").length,
      younger: members.filter((member) => bandOf(member.age, from) === 0).length,
      older: members.filter((member) => bandOf(member.age, from) === 1).length,
      campuses,
    }
  })
}
const unassigned = (camp: CampId, gender: string) => campersOf(camp).filter((camper) => !camper.tribeId && camper.gender === gender).length

export function demoTribesState(campIds: CampId[]): TribesState {
  const camps: CampTribes[] = campIds.map((camp) => ({
    camp,
    ...settingsByCamp[camp],
    canCopy: false,
    ageSplit: olderFrom(camp),
    tribes: standingsOf(camp),
    unassignedGirls: unassigned(camp, "Female"),
    unassignedBoys: unassigned(camp, "Male"),
    removals: removals
      .filter((removal) => removal.camp === camp)
      .map((removal) => ({
        id: removal.id,
        removed: removal.tribe.name,
        removedColour: removal.tribe.colour,
        moved: removal.moves.length,
        swaps: removal.moves.filter((move) => move.arrived).map((move) => ({ camper: move.name, toTribe: move.toTribe, toColour: move.toColour })),
      })),
  }))
  return { editionId: currentEditionIds[0] ?? null, camps }
}

export function demoSaveTribes(camp: CampId, drafts: TribeDraft[], settings: DemoSettings) {
  tribesByCamp[camp] = drafts.map((draft) => ({
    id: draft.id ?? `demo-${camp}-new-${++newTribeNumber}`,
    name: draft.name.trim(),
    colour: draft.colour.toLowerCase(),
  }))
  settingsByCamp[camp] = settings
  for (const camper of campersOf(camp)) giveTribe(camper, tribesOf(camp).find((tribe) => tribe.id === camper.tribeId) ?? null)
  changed()
}

// A preview works on copies of who is where; applying keeps the result.
export function demoPlan(camp: CampId, apply: boolean): TribePlan {
  const before = new Map(campersOf(camp).map((camper) => [camper, camper.tribeId ?? null]))
  let moved = 0
  const movable = campersOf(camp).filter((camper) => camper.status === "Registered" && !movedByHand.has(camper.id))
  for (const camper of movable) giveTribe(camper, null)
  for (const camper of movable) {
    giveTribe(camper, chooseTribe(camper))
    if ((camper.tribeId ?? null) !== before.get(camper)) moved += 1
  }
  const plan: TribePlan = {
    applied: apply,
    moved,
    placed: campersOf(camp).filter((camper) => camper.tribeId).length,
    ageSplit: olderFrom(camp),
    tribes: standingsOf(camp),
    unassignedGirls: unassigned(camp, "Female"),
    unassignedBoys: unassigned(camp, "Male"),
  }
  if (apply) changed()
  else for (const [camper, tribeId] of before) giveTribe(camper, tribesOf(camp).find((tribe) => tribe.id === tribeId) ?? null)
  return plan
}

// Removes a tribe and re-homes all of its campers over the others, by the same rules as the database. A preview puts everything back afterwards.
export function demoRemoveTribe(tribeId: string, apply: boolean): TribeRemoval {
  const camp = (Object.keys(tribesByCamp) as CampId[]).find((id) => tribesOf(id).some((tribe) => tribe.id === tribeId))
  const gone = camp && tribesOf(camp).find((tribe) => tribe.id === tribeId)
  if (!camp || !gone) throw new ApiError("That tribe wasn't found.", "not_found")
  if (tribesOf(camp).length <= minTribes) throw new ApiError(`${camp} needs at least ${minTribes} tribes, so ${gone.name} can't be removed.`, "invalid")

  const homeless = campersOf(camp).filter((camper) => camper.tribeId === tribeId)
  const wasPinned = new Set(homeless.filter((camper) => movedByHand.has(camper.id)).map((camper) => camper.id))
  const position = tribesOf(camp).findIndex((tribe) => tribe.id === tribeId)
  const handMovedBefore = new Set(movedByHand)
  const tribesBefore = tribesByCamp[camp]
  for (const camper of homeless) {
    giveTribe(camper, null)
    movedByHand.delete(camper.id)
  }
  tribesByCamp[camp] = tribesBefore.filter((tribe) => tribe.id !== tribeId)
  for (const camper of homeless) giveTribe(camper, chooseTribe(camper))
  const moved: MovedCamper[] = homeless
    .map((camper) => ({
      attendeeId: camper.id,
      name: `${camper.firstName} ${camper.lastName}`,
      arrived: camper.status !== "Registered",
      toTribeId: camper.tribeId ?? "",
      toTribe: camper.tribe ?? "",
      toColour: camper.tribeColour ?? "",
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
  const removal: TribeRemoval = {
    applied: apply,
    removalId: null,
    removed: gone.name,
    removedColour: gone.colour,
    arrivedCount: moved.filter((camper) => camper.arrived).length,
    moved,
    ageSplit: olderFrom(camp),
    tribes: standingsOf(camp),
    unassignedGirls: unassigned(camp, "Female"),
    unassignedBoys: unassigned(camp, "Male"),
  }
  if (apply) {
    removalNumber += 1
    removal.removalId = `demo-removal-${removalNumber}`
    removals.push({ id: removal.removalId, camp, tribe: gone, position, moves: moved.map((move) => ({ ...move, wasPinned: wasPinned.has(move.attendeeId) })) })
    changed()
  } else {
    tribesByCamp[camp] = tribesBefore
    for (const camper of homeless) giveTribe(camper, gone)
    movedByHand.clear()
    handMovedBefore.forEach((id) => movedByHand.add(id))
  }
  return removal
}

// Brings a removed tribe back and returns its campers, except those moved by hand since, as the database does.
export function demoUndoRemoval(removalId: string): TribeUndo {
  const removal = removals.find((entry) => entry.id === removalId)
  if (!removal) throw new ApiError("That removal can no longer be undone.", "not_found")
  const { camp, tribe } = removal
  if (tribesOf(camp).length >= maxTribes)
    throw new ApiError(`${camp} already has ${maxTribes} tribes, so ${tribe.name} can't come back. Remove another tribe first.`, "invalid")
  if (tribesOf(camp).some((other) => other.name.toLowerCase() === tribe.name.toLowerCase()))
    throw new ApiError(`A tribe called ${tribe.name} exists now. Rename it first, then undo.`, "conflict")
  tribesByCamp[camp] = [...tribesOf(camp).slice(0, removal.position), tribe, ...tribesOf(camp).slice(removal.position)]
  let restored = 0
  let restoredArrived = 0
  for (const move of removal.moves) {
    const camper = roster.find((entry) => entry.id === move.attendeeId)
    if (!camper || camper.tribeId !== move.toTribeId || movedByHand.has(camper.id)) continue
    giveTribe(camper, tribe)
    if (move.wasPinned) movedByHand.add(camper.id)
    restored += 1
    if (move.arrived) restoredArrived += 1
  }
  removals = removals.filter((entry) => entry.id !== removalId)
  changed()
  return { restored, restoredArrived, notRestored: removal.moves.length - restored }
}

export function demoDismissRemoval(removalId: string) {
  removals = removals.filter((entry) => entry.id !== removalId)
  changed()
}

export function demoMove(camperId: string, tribeId: string) {
  const camper = roster.find((entry) => entry.id === camperId)
  const tribe = camper && tribesOf(camper.camp).find((entry) => entry.id === tribeId)
  if (!camper || !tribe) throw new Error("That camper or tribe wasn't found.")
  giveTribe(camper, tribe)
  movedByHand.add(camper.id)
  changed()
}

// A camper who arrives without a tribe gets one at check-in. Returns the tribes of those checked in, as the real check-in does.
export function demoArrive(camperIds: string[]): { name: string }[] {
  const arrivals = roster.filter((camper) => camperIds.includes(camper.id))
  for (const camper of arrivals) if (!camper.tribeId) giveTribe(camper, chooseTribe(camper))
  changed()
  return arrivals.flatMap((camper) => (camper.tribe ? [{ name: camper.tribe }] : []))
}
