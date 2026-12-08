// The counts the dashboard shows, worked out from the camper and facilitator records (lib/records.ts) so the charts, the Quick
// summary, every camp's "spots used" and the roster can never disagree. The backend will serve these as queries over the same tables.
// Only raw counts are kept: pending arrivals (registered - checked in) and present on site (checked in - checked out) are derived.
// Everything here is computed when it is asked for, never when the file loads (records and camp data import each other).
import { currentEditionIds } from "@/lib/editions"
import { campers, facilitators, type Camper, type Facilitator } from "@/lib/records"

export type CampKey = "MYF" | "MYA"
export type CampScope = "all" | CampKey // the dashboard tabs: All camps, MYF, MYA

type CampCounts = {
  registered: number // every camper registered for this camp, online and walk-in
  walkIn: number // registered at the desk, checked in as present straight away
  onlineCheckedIn: number // registered online (or in advance) and checked in on arrival
  checkedOut: number // checked in, then checked out before camp ended
  male: number // campers on site, by gender: male + female = present
  female: number
  registeredMale: number // every registered camper, by gender: registeredMale + registeredFemale = registered
  registeredFemale: number
  baptismRequests: number // campers who said at registration that they want to be baptised
  facilitatorsOnly: FacilitatorCounts // facilitators who registered for this camp alone
}

// Facilitators check in and leave like campers do. Present on site (checked in - checked out) is derived, as for campers.
type FacilitatorCounts = {
  registered: number
  checkedIn: number // arrived, including those who have since left
  checkedOut: number // checked in, then checked out before camp ended
}

export type DashboardStats = {
  MYF: CampCounts
  MYA: CampCounts
  facilitatorsBoth: FacilitatorCounts // facilitators who chose "Both" when registering: they serve MYF and MYA
}

const arrived = (camper: Camper) => camper.status !== "Registered"
// Registered at the desk and checked in straight away (a waiver issued in advance is not a desk registration).
const atTheDesk = (camper: Camper) => camper.channel === "Walk-in" && arrived(camper) && (!camper.waiver || camper.waiver.source === "Walk-in")

export type StatsSource = { campers: Camper[]; facilitators: Facilitator[] }

// In an open edition "Checked out" means they left before camp ended. In a closed edition everyone has left, so nobody counts as checked out.
function facilitatorCountsFor(list: Facilitator[], open: boolean): FacilitatorCounts {
  return {
    registered: list.length,
    checkedIn: list.filter((facilitator) => facilitator.status !== "Registered").length,
    checkedOut: open ? list.filter((facilitator) => facilitator.status === "Checked out").length : 0,
  }
}

const facilitatorsServing = (source: StatsSource, editionId: string, camp: CampKey | "Both") =>
  source.facilitators.filter((facilitator) => facilitator.editionId === editionId && facilitator.camp === camp)

function countsFor(source: StatsSource, editionId: string, camp: CampKey, open: boolean): CampCounts {
  const list = source.campers.filter((camper) => camper.editionId === editionId && camper.camp === camp)
  const desk = list.filter(atTheDesk)
  // In an open edition a "Checked out" camper left before camp ended. In a closed edition everyone has left, so all who attended count as present.
  const present = list.filter((camper) => (open ? camper.status === "Checked in" : arrived(camper)))
  return {
    registered: list.length,
    walkIn: desk.length,
    onlineCheckedIn: list.filter((camper) => arrived(camper) && !atTheDesk(camper)).length,
    checkedOut: open ? list.filter((camper) => camper.status === "Checked out").length : 0,
    male: present.filter((camper) => camper.gender === "Male").length,
    female: present.filter((camper) => camper.gender === "Female").length,
    registeredMale: list.filter((camper) => camper.gender === "Male").length,
    registeredFemale: list.filter((camper) => camper.gender === "Female").length,
    baptismRequests: list.filter((camper) => camper.baptised).length,
    facilitatorsOnly: facilitatorCountsFor(facilitatorsServing(source, editionId, camp), open),
  }
}

// The counts of one edition. An unknown edition counts as closed and empty.
export function statsForEdition(
  editionId: string,
  source: StatsSource = { campers, facilitators },
  openEditionIds: string[] = currentEditionIds
): DashboardStats {
  const open = openEditionIds.includes(editionId)
  return {
    MYF: countsFor(source, editionId, "MYF", open),
    MYA: countsFor(source, editionId, "MYA", open),
    facilitatorsBoth: facilitatorCountsFor(facilitatorsServing(source, editionId, "Both"), open),
  }
}

const keysFor = (scope: CampScope): CampKey[] => (scope === "all" ? ["MYF", "MYA"] : [scope])

// Which camps the open edition runs and which of those a Super admin has closed. Someone who never arrived is "pending" while their camp is
// still running, and a "no-show" once it has closed.
export type CampStates = { running: CampKey[]; closed: CampKey[] }
export const allCampsRunning: CampStates = { running: ["MYF", "MYA"], closed: [] }

// The figures for one tab. A facilitator who chose Both counts in the MYF tab and in the MYA tab, and once in All camps.
export function statsFor(scope: CampScope, stats: DashboardStats = statsForEdition(currentEditionIds[0]), camps: CampStates = allCampsRunning) {
  const sum = (field: Exclude<keyof CampCounts, "facilitatorsOnly">) => keysFor(scope).reduce((total, key) => total + stats[key][field], 0)
  const registered = sum("registered")
  const checkedIn = sum("onlineCheckedIn") + sum("walkIn")
  const facilitatorSum = (field: keyof FacilitatorCounts) =>
    keysFor(scope).reduce((total, key) => total + stats[key].facilitatorsOnly[field], 0) + stats.facilitatorsBoth[field]
  const facilitatorsCheckedIn = facilitatorSum("checkedIn")
  const closedKeys = keysFor(scope).filter((key) => camps.closed.includes(key))
  const openKeys = keysFor(scope).filter((key) => !camps.closed.includes(key))
  const total = (keys: CampKey[], count: (key: CampKey) => number) => keys.reduce((sum, key) => sum + count(key), 0)
  const campersNotArrived = (key: CampKey) => stats[key].registered - stats[key].onlineCheckedIn - stats[key].walkIn
  const facilitatorsNotArrived = (key: CampKey) => stats[key].facilitatorsOnly.registered - stats[key].facilitatorsOnly.checkedIn
  // A facilitator serving both camps is still expected until the last running camp has closed.
  const bothNotArrived = stats.facilitatorsBoth.registered - stats.facilitatorsBoth.checkedIn
  const bothClosed = camps.running.length > 0 && camps.running.every((key) => camps.closed.includes(key))
  return {
    registered,
    walkIn: sum("walkIn"),
    onlineCheckedIn: sum("onlineCheckedIn"),
    checkedOut: sum("checkedOut"),
    male: sum("male"),
    female: sum("female"),
    registeredMale: sum("registeredMale"),
    registeredFemale: sum("registeredFemale"),
    baptismRequests: sum("baptismRequests"),
    facilitators: facilitatorSum("registered"),
    facilitatorsCheckedIn,
    facilitatorsPendingArrivals: total(openKeys, facilitatorsNotArrived) + (bothClosed ? 0 : bothNotArrived),
    facilitatorsNoShows: total(closedKeys, facilitatorsNotArrived) + (bothClosed ? bothNotArrived : 0),
    facilitatorsCheckedOut: facilitatorSum("checkedOut"),
    facilitatorsPresent: facilitatorsCheckedIn - facilitatorSum("checkedOut"),
    checkedIn,
    pendingArrivals: total(openKeys, campersNotArrived), // registered, not arrived yet, at a camp that is still running
    noShows: total(closedKeys, campersNotArrived), // registered, never arrived, at a camp that has closed
    showsNoShows: closedKeys.length > 0, // a camp in this tab has closed, so the charts have a no-show part
    present: checkedIn - sum("checkedOut"), // on site right now
  }
}

// Who is still checked in at a camp and would be checked out if it closed now: its campers, and the facilitators serving it alone. Those
// serving Both leave only with the last running camp, so they count only when `lastToClose` says no other running camp is still open.
export function leavingWhenClosed(camp: CampKey, stats: DashboardStats, lastToClose: boolean) {
  const present = (counts: FacilitatorCounts) => counts.checkedIn - counts.checkedOut
  return {
    campers: stats[camp].onlineCheckedIn + stats[camp].walkIn - stats[camp].checkedOut,
    facilitators: present(stats[camp].facilitatorsOnly) + (lastToClose ? present(stats.facilitatorsBoth) : 0),
  }
}

// Spots a camp has used: its campers plus every facilitator serving it (including those who chose Both).
export const campSpotsUsed = (key: CampKey, stats: DashboardStats = statsForEdition(currentEditionIds[0])) =>
  stats[key].registered + stats[key].facilitatorsOnly.registered + stats.facilitatorsBoth.registered
