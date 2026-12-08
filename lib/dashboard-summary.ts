import { allCampsRunning, statsFor, statsForEdition, type CampKey, type CampScope, type CampStates, type StatsSource } from "@/lib/dashboard-stats"

// With the database connected the counts are worked out from its roster; otherwise from the sample records. `running` and `closed` say which
// camps the open edition runs and which of those a Super admin has closed (everyone checked out); with neither given, both camps are running.
export type Source = { records?: StatsSource; openIds?: string[]; running?: CampKey[]; closed?: CampKey[] }
// The camps' running and closed state the counts are read with.
export const campStatesOf = (source: Source): CampStates => ({ running: source.running ?? allCampsRunning.running, closed: source.closed ?? [] })
export const editionStats = (editionId: string, source: Source) => statsForEdition(editionId, source.records, source.openIds)

const bothCamps: CampKey[] = ["MYF", "MYA"]

// What the last card says depends on the camps in the selected tab: while any is running it counts who is on site (and says how many attended a
// closed camp); once all are closed nobody is on site any more, so it counts everyone who attended.
type CardState = { kind: "running" } | { kind: "mixed"; openCamp: CampKey; closedCamp: CampKey } | { kind: "closed" }
function cardState(scope: CampScope, source: Source): CardState {
  const inScope = (scope === "all" ? bothCamps : [scope]).filter((camp) => (source.running ?? bothCamps).includes(camp))
  const closed = inScope.filter((camp) => source.closed?.includes(camp))
  if (inScope.length === 0 || closed.length === 0) return { kind: "running" }
  if (closed.length === inScope.length) return { kind: "closed" }
  return { kind: "mixed", openCamp: inScope.find((camp) => !closed.includes(camp))!, closedCamp: closed[0] }
}

// A label may hold a line break: the part after it is shown on its own line (the card and the saved image both honour it).
// Read three to a row in the saved image: campers, then facilitators, then baptism requests beside everyone on site, which takes the
// rest of its row and is tinted as the headline figure (summary-image.tsx). Every number belongs to the selected tab.
export function summaryItems(scope: CampScope, editionId: string, source: Source): [string, string][] {
  const edition = editionStats(editionId, source)
  const stats = statsFor(scope, edition, campStatesOf(source))
  const state = cardState(scope, source)
  const attended = (counts: ReturnType<typeof statsFor>) => counts.checkedIn + counts.facilitatorsCheckedIn
  const last: [string, string] =
    state.kind === "closed"
      ? [String(attended(stats)), "Total campers and facilitators who attended"]
      : state.kind === "mixed"
        ? [
            String(statsFor(state.openCamp, edition).present + statsFor(state.openCamp, edition).facilitatorsPresent),
            `Total campers and facilitators on site\n(${state.closedCamp} closed: ${attended(statsFor(state.closedCamp, edition))} attended)`,
          ]
        : [String(stats.present + stats.facilitatorsPresent), "Total campers and facilitators on site"]
  return [
    [String(stats.registered), "Total registered campers"],
    [String(stats.checkedIn), "Campers checked in"],
    state.kind === "closed" ? [String(stats.noShows), "No-shows"] : [String(stats.pendingArrivals), "Pending arrivals"],
    [String(stats.facilitators), "Registered facilitators"],
    [String(stats.facilitatorsCheckedIn), "Facilitators checked in"],
    state.kind === "closed"
      ? [String(stats.facilitatorsNoShows), "Facilitator no-shows"]
      : [String(stats.facilitatorsPendingArrivals), "Pending facilitators arrival"],
    [String(stats.baptismRequests), "Baptism requests"],
    last,
  ]
}
