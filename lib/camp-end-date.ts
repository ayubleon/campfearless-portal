// What System health needs to know about the camps' dates: when the last camp of the open edition ends. Kept apart from the screens and the network
// so the rule can be tested alone. `camps` is the list camp_setup_state gives (every camp, with its dates only when it belongs to the open edition).
export type CampDates = { editionId: string | null; campEnd: string | null; runs: boolean | null }

// A camp that does not run this year (runs is false) is ignored. When a running camp has no end date yet the answer is null: "camp is over" must
// never be claimed while a date is still missing. Dates are "YYYY-MM-DD", so the latest one is also the largest as text.
export function lastCampEndDate(camps: CampDates[]): string | null {
  const running = camps.filter((camp) => camp.editionId !== null && camp.runs === true)
  if (running.length === 0) return null
  const ends = running.map((camp) => camp.campEnd)
  if (ends.some((end) => end === null)) return null
  return ends.reduce<string>((latest, end) => (end !== null && end > latest ? end : latest), "")
}
