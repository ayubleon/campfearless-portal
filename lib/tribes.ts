// Tribes: the coloured groups a camp's campers are placed in, for sports teams and camping areas and for the tag handed out at check-in. The database does
// the placing (supabase/migrations/0063_tribes.sql); this file holds what the screens share: the shapes of the answers, the colours on offer, the checks that
// give instant feedback in the Setup form (the database checks again), and the colour helpers.
import type { CampId } from "@/lib/camp-data"

export type TribeStanding = {
  id: string
  name: string
  colour: string // "#rrggbb"
  girls: number
  boys: number
  arrived: number
  younger: number
  older: number
  campuses: Record<string, number> // campers per campus name
}

// One camp's tribes and settings for the open edition. `canCopy` is true when an earlier edition had tribes for this camp and this one has none yet.
export type CampTribes = {
  camp: CampId
  spreadCampuses: boolean
  spreadSiblings: boolean
  canCopy: boolean
  ageSplit: number | null // the age where the older half of the camp starts, worked out by the database; null while nobody is registered
  tribes: TribeStanding[]
  unassignedGirls: number
  unassignedBoys: number
  removals: TribeRemovalNote[]
}

export type TribesState = { editionId: string | null; camps: CampTribes[] }

// What planning answers with: how each tribe would stand (a preview) or now stands (applied), and how many campers were placed or moved.
export type TribePlan = {
  applied: boolean
  moved: number
  placed: number
  ageSplit: number | null
  tribes: TribeStanding[]
  unassignedGirls: number
  unassignedBoys: number
}

// A removed tribe, kept on the Tribes page until it is dismissed or undone: how many campers moved, and the campers who had already arrived (they hold the
// removed tribe's tag and must swap it for the one of their new tribe).
export type TribeRemovalNote = {
  id: string
  removed: string
  removedColour: string
  moved: number
  swaps: { camper: string; toTribe: string; toColour: string }[]
}

// What undoing a removal answers with.
export type TribeUndo = { restored: number; restoredArrived: number; notRestored: number }

// One camper who was moved when their tribe was removed. `arrived` means they hold a tag of the removed tribe and need the new one.
export type MovedCamper = { attendeeId: string; name: string; arrived: boolean; toTribeId: string; toTribe: string; toColour: string }

// What removing a tribe answers with: who went where (a preview, or what was done) and how the remaining tribes stand.
export type TribeRemoval = {
  applied: boolean
  removalId: string | null
  removed: string
  removedColour: string
  arrivedCount: number
  moved: MovedCamper[]
  ageSplit: number | null
  tribes: TribeStanding[]
  unassignedGirls: number
  unassignedBoys: number
}

// A tribe as it is being edited in Setup. `id` is null for one that has not been saved yet.
export type TribeDraft = { id: string | null; name: string; colour: string }

export const minTribes = 2
export const maxTribes = 6
export const tribeNameMaxLength = 20

// Six colours that are easy to tell apart on a tag and on screen, one per possible tribe: the swatches in the colour picker, and the colours new tribes
// start with. The picker also takes any other colour.
export const tribeColourChoices = ["#dc2626", "#2563eb", "#16a34a", "#f59e0b", "#7c3aed", "#0891b2"]

const channelOf = (colour: string, start: number) => parseInt(colour.slice(start, start + 2), 16)

const colourDistance = (a: string, b: string) => Math.sqrt([1, 3, 5].reduce((sum, start) => sum + (channelOf(a, start) - channelOf(b, start)) ** 2, 0))
// Below this the eye struggles to tell two colours apart on a tag, so Setup warns (it does not forbid: two shades of blue may be wanted).
const tooAlikeBelow = 60

// The names of two tribes whose colours are close enough to be mistaken for each other, or null when all are clearly different.
export function alikeColours(drafts: TribeDraft[]): [string, string] | null {
  for (let first = 0; first < drafts.length; first++) {
    for (let second = first + 1; second < drafts.length; second++) {
      if (colourDistance(drafts[first].colour, drafts[second].colour) < tooAlikeBelow)
        return [drafts[first].name || "A tribe", drafts[second].name || "another tribe"]
    }
  }
  return null
}

// What is wrong with the tribes as typed, in plain words, or "" when they can be saved. The same rules the database enforces.
export function tribeSetupProblem(drafts: TribeDraft[]): string {
  if (drafts.length < minTribes || drafts.length > maxTribes) return `Choose between ${minTribes} and ${maxTribes} tribes.`
  if (drafts.some((draft) => draft.name.trim() === "")) return "Give every tribe a name."
  const names = drafts.map((draft) => draft.name.trim().toLowerCase())
  if (new Set(names).size !== names.length) return "Two tribes have the same name."
  const colours = drafts.map((draft) => draft.colour.toLowerCase())
  if (new Set(colours).size !== colours.length) return "Two tribes have the same colour."
  return ""
}

// Campers who have already been handed a tag and would be holding the wrong one after these edits: those in a saved tribe that is renamed or recoloured
// and has campers who arrived. Used to warn before saving, since a tag in a camper's hand can't be changed from here.
export function tagsChangedBy(drafts: TribeDraft[], saved: TribeStanding[]): { campers: number; tribes: string[] } {
  const changed = saved.filter((tribe) => {
    const draft = drafts.find((entry) => entry.id === tribe.id)
    return draft !== undefined && tribe.arrived > 0 && (draft.name.trim() !== tribe.name || draft.colour.toLowerCase() !== tribe.colour.toLowerCase())
  })
  return { campers: changed.reduce((total, tribe) => total + tribe.arrived, 0), tribes: changed.map((tribe) => tribe.name) }
}

// A new, unsaved tribe: the first colour on offer that no tribe uses yet.
export function newTribeDraft(existing: TribeDraft[]): TribeDraft {
  const used = new Set(existing.map((draft) => draft.colour.toLowerCase()))
  return { id: null, name: "", colour: tribeColourChoices.find((colour) => !used.has(colour)) ?? tribeColourChoices[0] }
}

// Camps usually run four tribes whatever their size, so that is what Setup opens with for a camp that has none yet: four blank tribes, each with its
// own colour. An admin can add more (up to maxTribes) or remove some (down to minTribes).
const usualTribeCount = 4
export function startingDrafts(): TribeDraft[] {
  const drafts: TribeDraft[] = []
  while (drafts.length < usualTribeCount) drafts.push(newTribeDraft(drafts))
  return drafts
}

export const draftsOf = (tribes: TribeStanding[]): TribeDraft[] => tribes.map((tribe) => ({ id: tribe.id, name: tribe.name, colour: tribe.colour }))

// How much the tribes differ in some count (their Female campers, say): the largest minus the smallest. Zero or one is as even as whole people allow.
// Zero or one is as even as whole people allow.
export const gapAcross = (values: number[]) => (values.length === 0 ? 0 : Math.max(...values) - Math.min(...values))

// What the desk should say after a check-in: which tag to hand over, from the tribes the check-in answered with. "" when nobody got a tribe (none set up).
export function tagNote(answer: unknown): string {
  const tribes = (answer as { tribes?: { name: string }[] } | null)?.tribes ?? []
  if (tribes.length === 0) return ""
  const names = Array.from(new Set(tribes.map((tribe) => tribe.name)))
  return `Hand over the ${names.join(" and ")} ${names.length === 1 ? "tag" : "tags"}.`
}
