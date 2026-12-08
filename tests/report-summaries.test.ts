import { describe, expect, it } from "vitest"
import { campusSummary, teamSummary } from "@/lib/report-summaries"

describe("campus summary", () => {
  const campers = [
    { camp: "MYF", campus: "Juja" },
    { camp: "MYF", campus: "Juja" },
    { camp: "MYA", campus: "Juja" },
    { camp: "MYA", campus: "Awendo" },
    { camp: "MYF", campus: "Invited" },
  ]
  const facilitators = [{ campus: "Juja" }, { campus: "Juja" }, { campus: "Awendo" }]
  const { columns, rows } = campusSummary(campers, facilitators, ["Juja", "Awendo", "Bondo"], "Invited", ["MYF", "MYA"])

  it("lists every campus A to Z with its MYF, MYA and total, then the invited line", () => {
    expect(columns).toEqual(["Campus", "MYF", "MYA", "Total"])
    expect(rows.slice(0, 4).map((row) => row.cells)).toEqual([
      ["Awendo", "0", "1", "1"],
      ["Bondo", "0", "0", "0"],
      ["Juja", "2", "1", "3"],
      ["Invited", "1", "0", "1"],
    ])
  })

  it("closes the campers with their totals, and lists the facilitators per campus with their own total", () => {
    expect(rows[4]).toEqual({ cells: ["Total", "3", "2", "5"], kind: "total" })
    expect(rows.slice(5).map((row) => row.cells)).toEqual([
      ["", "", "", ""],
      ["Facilitators", "", "", ""],
      ["Awendo", "", "", "1"],
      ["Juja", "", "", "2"],
      ["Total", "", "", "3"],
    ])
  })
})

describe("team summary", () => {
  it("writes teams with people first, then a blank line, then the empty teams, each A to Z", () => {
    const { lines } = teamSummary([{ team: "Kitchen" }, { team: "Kitchen" }, { team: "Games" }], ["Security", "Kitchen", "Games", "Finance"])
    expect(lines).toEqual(["Games - 1", "Kitchen - 2", "", "Finance - 0", "Security - 0"])
  })

  it("has no blank line when every team has people or none does", () => {
    expect(teamSummary([{ team: "A" }], ["A"]).lines).toEqual(["A - 1"])
    expect(teamSummary([], ["B", "A"]).lines).toEqual(["A - 0", "B - 0"])
  })
})
