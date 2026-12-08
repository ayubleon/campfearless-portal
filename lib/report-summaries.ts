// The two counting reports in Reports: how many campers (and facilitators) each campus brought, and how many facilitators each team has.
// They only count; the screens decide which records are counted (the filters) and how the result is drawn.

// One line of a summary. A heading names a section, a total closes one, a blank line separates sections.
export type SummaryRow = { cells: string[]; kind?: "heading" | "total" | "blank" }

const byName = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base" })
const countBy = (names: string[]) => names.reduce((counts, name) => counts.set(name, (counts.get(name) ?? 0) + 1), new Map<string, number>())

// Every campus gets a line, even with nobody, so the list can be checked against the camps' own list. Campers from outside Mavuno ("Invited")
// are counted on their own line after the campuses. The facilitators follow in a second section that shows only the campuses that sent some.
export function campusSummary(
  campers: { camp: string; campus: string }[],
  facilitators: { campus: string }[],
  campusNames: string[],
  invited: string,
  camps: [string, string]
): { columns: string[]; rows: SummaryRow[] } {
  const [first, second] = camps
  const countOf = (campus: string, camp: string) => campers.filter((camper) => camper.campus === campus && camper.camp === camp).length
  const lines = [...[...campusNames].sort(byName), invited].map((campus) => {
    const inFirst = countOf(campus, first)
    const inSecond = countOf(campus, second)
    return { campus, inFirst, inSecond }
  })
  const rows: SummaryRow[] = lines.map(({ campus, inFirst, inSecond }) => ({ cells: [campus, String(inFirst), String(inSecond), String(inFirst + inSecond)] }))
  const totalFirst = lines.reduce((sum, line) => sum + line.inFirst, 0)
  const totalSecond = lines.reduce((sum, line) => sum + line.inSecond, 0)
  rows.push({ cells: ["Total", String(totalFirst), String(totalSecond), String(totalFirst + totalSecond)], kind: "total" })

  const perCampus = countBy(facilitators.map((facilitator) => facilitator.campus))
  rows.push({ cells: ["", "", "", ""], kind: "blank" }, { cells: ["Facilitators", "", "", ""], kind: "heading" })
  ;[...perCampus.keys()].sort(byName).forEach((campus) => rows.push({ cells: [campus, "", "", String(perCampus.get(campus))] }))
  rows.push({ cells: ["Total", "", "", String(facilitators.length)], kind: "total" })
  return { columns: ["Campus", first, second, "Total"], rows }
}

// A team with facilitators is listed as "Team - 3". Teams that have nobody follow after a blank line, each as "Team - 0", all in A to Z order.
export function teamSummary(facilitators: { team: string }[], teamNames: string[]): { lines: string[]; rows: SummaryRow[] } {
  const perTeam = countBy(facilitators.map((facilitator) => facilitator.team))
  const names = Array.from(new Set([...teamNames, ...perTeam.keys()])).sort(byName)
  const withPeople = names.filter((name) => (perTeam.get(name) ?? 0) > 0)
  const empty = names.filter((name) => (perTeam.get(name) ?? 0) === 0)
  const line = (name: string) => `${name} - ${perTeam.get(name) ?? 0}`
  const lines = [...withPeople.map(line), ...(withPeople.length > 0 && empty.length > 0 ? [""] : []), ...empty.map(line)]
  const rows: SummaryRow[] = lines.map((text) =>
    text === "" ? { cells: ["", ""], kind: "blank" } : { cells: [text.slice(0, text.lastIndexOf(" - ")), text.slice(text.lastIndexOf(" - ") + 3)] }
  )
  return { lines, rows }
}
