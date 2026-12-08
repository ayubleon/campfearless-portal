import { liveMode } from "@/lib/supabase"

export type Network = { id: string; name: string }

// The made-up networks and campuses are for the demo and the tests only: the live portal starts empty and takes the real ones from the database.
export const initialNetworks: Network[] = liveMode
  ? []
  : [
      { id: "multipliers", name: "Multipliers" },
      { id: "limitless", name: "Limitless" },
      { id: "catalyst", name: "Catalyst" },
      { id: "igniters", name: "Igniters" },
      { id: "lifegivers", name: "Lifegivers" },
    ]

export const campusesByNetwork: Record<string, string[]> = liveMode
  ? {}
  : {
      multipliers: ["Hill City", "Bondo", "Diani", "Kisumu", "Kitengela", "Mombasa", "Kitale", "Mwangaza", "Multipliers"],
      limitless: ["Chuka", "Donholm", "Far East", "Kizazi", "Limitless", "Mashariki"],
      catalyst: ["Catalyst", "Kikuyu", "Lavington", "Madaraka", "Kiambio", "Mathare", "Downtown"],
      igniters: ["Connect", "Karen", "Igniters"],
      lifegivers: ["Lifegivers", "Bustani", "Nawiri", "Juja", "Kiambu Road", "Limuru", "Lifeway"],
    }

// One A to Z list of every campus: campers often don't know which network their campus belongs to.
export const allCampuses = Object.values(campusesByNetwork)
  .flat()
  .sort((a, b) => a.localeCompare(b))
// With the database connected, lib/hydrate.ts refills the lists above and this one in place.
// The database id and the number of registrations (every camp and edition) of each campus, by name. Empty without the database.
export const campusMeta: Record<string, { id: string; campers: number }> = {}
export const refreshAllCampuses = () => {
  allCampuses.splice(
    0,
    allCampuses.length,
    ...Object.values(campusesByNetwork)
      .flat()
      .sort((a, b) => a.localeCompare(b))
  )
}
export const resetDeletedCampuses = (names: string[]) => {
  deletedCampuses.clear()
  names.forEach((name) => deletedCampuses.add(name))
}

// A deleted campus is archived, not erased: it leaves the lists people choose from, but every record that already has it keeps it,
// and reports show it as "Hill City (deleted)" (like a removed user). A backend placeholder: the real table has a `deleted_at` column.
// Sample: Mathare was deleted after campers had registered there, so it shows as "Mathare (deleted)" in reports.
const deletedCampuses = new Set<string>(liveMode ? [] : ["Mathare"])
export const markCampusDeleted = (name: string) => {
  deletedCampuses.add(name)
}
export const isCampusDeleted = (name: string) => deletedCampuses.has(name)
export const campusLabel = (name: string) => (deletedCampuses.has(name) ? `${name} (deleted)` : name)
// The campuses someone can choose for a new registration.
export const activeCampuses = () => allCampuses.filter((name) => !deletedCampuses.has(name))

// Campers who are not from Mavuno type a church or organisation. Whatever they type, their campus is "Invited" (the church is kept
// separately), so one filter brings up every outside camper. It is not a real campus: nobody chooses it, and it can't be edited or deleted.
export const invitedCampus = "Invited"
// The campuses a report or table can filter by: every real campus, then Invited.
export const filterCampuses = () => [...allCampuses, invitedCampus]

// The network a campus belongs to (its name), or null for Invited and campuses not in any network. Reports filter by it.
export const networkOfCampus = (campus: string): string | null => {
  const entry = Object.entries(campusesByNetwork).find(([, names]) => names.includes(campus))
  return entry ? (initialNetworks.find((network) => network.id === entry[0])?.name ?? null) : null
}
// Network names, A to Z, and the campuses of one of them.
export const networkNames = () => initialNetworks.map((network) => network.name).sort((a, b) => a.localeCompare(b))
export const campusesOfNetwork = (name: string) => {
  const network = initialNetworks.find((item) => item.name === name)
  return network ? [...(campusesByNetwork[network.id] ?? [])].sort((a, b) => a.localeCompare(b)) : []
}
