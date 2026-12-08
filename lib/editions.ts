import { liveMode } from "@/lib/supabase"

// A camp edition is one run of the camps, named by the administrator ("Easter 2026", "December 2026"), so it can follow
// any rhythm: quarterly, three a year, one a year. A backend placeholder. Registrations, payments, waivers and
// facilitators belong to an edition; campuses, networks, users and roles do not. Newest first.
// An edition has no dates of its own: each camp in it (MYF, MYA) has its own, set in Camp setup (see `editionDates` in camp-data).
// restrictUntilCampDay: while on, only a Super admin can check in, cancel a registration, or register a walk-in in a camp whose own
// camp day (campStart) hasn't arrived yet. One switch for the whole edition, not one per camp.
export type Edition = { id: string; name: string; open: boolean; facilitatorFee: number; restrictUntilCampDay: boolean } // facilitators pay one fee per edition (KES)

// Made-up editions for the demo and the tests only. The live portal starts empty and takes the real ones from the database (lib/hydrate.ts).
export const editions: Edition[] = liveMode
  ? []
  : [
      { id: "dec-2026", name: "December 2026", open: true, facilitatorFee: 500, restrictUntilCampDay: true },
      { id: "aug-2026", name: "August 2026", open: false, facilitatorFee: 500, restrictUntilCampDay: false },
      { id: "easter-2026", name: "Easter 2026", open: false, facilitatorFee: 500, restrictUntilCampDay: false },
    ]

// The edition that is open for registration. Reports open on it.
export const currentEditionIds = editions.filter((edition) => edition.open).map((edition) => edition.id)

// Creating an edition opens it and closes the others (one is open at a time). A placeholder for the server: the lists are updated in place.
export function startEdition(edition: Edition) {
  for (const item of editions) item.open = false
  editions.unshift({ ...edition, open: true })
  currentEditionIds.splice(0, currentEditionIds.length, edition.id)
}

// Closing an edition, or reopening one (which closes the one that is open). Also updates the list of open editions the other screens read.
export function setEditionOpen(id: string, open: boolean) {
  for (const item of editions) item.open = open ? item.id === id : item.open && item.id !== id
  currentEditionIds.splice(0, currentEditionIds.length, ...editions.filter((item) => item.open).map((item) => item.id))
}

// Deleting an edition (only one with no registrations; the server checks that for real). Also updates the list of open editions.
export function removeEdition(id: string) {
  const index = editions.findIndex((item) => item.id === id)
  if (index !== -1) editions.splice(index, 1)
  currentEditionIds.splice(0, currentEditionIds.length, ...editions.filter((item) => item.open).map((item) => item.id))
}

export function editionLabel(id: string) {
  return editions.find((edition) => edition.id === id)?.name ?? id
}

// "December 2026", "Easter 2026 and August 2026", "Easter 2026, August 2026 and December 2026", or "All editions".
export function editionTitle(ids: string[], list: Edition[] = editions) {
  const chosen = list
    .filter((edition) => ids.includes(edition.id))
    .sort((a, b) => list.findIndex((edition) => edition.id === b.id) - list.findIndex((edition) => edition.id === a.id))
  if (chosen.length === 0) return "No editions"
  if (chosen.length === list.length && list.length > 1) return "All editions"
  const names = chosen.map((edition) => edition.name)
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`
}

export const editionRank = (id: string) => editions.findIndex((edition) => edition.id === id)

export const facilitatorFeeOf = (editionId: string) => editions.find((edition) => edition.id === editionId)?.facilitatorFee ?? 0
export const restrictUntilCampDayOf = (editionId: string) => editions.find((edition) => edition.id === editionId)?.restrictUntilCampDay ?? false
// Kept in sync with the shared record regardless of whether the database is connected (like setCampRuns in lib/camp-data.ts), so every
// screen that reads an edition's restriction sees the same value, not just the Camp setup screen's own local state.
export const setRestrictUntilCampDay = (editionId: string, value: boolean) => {
  const edition = editions.find((item) => item.id === editionId)
  if (edition) edition.restrictUntilCampDay = value
}
