import { describe, expect, it } from "vitest"

import { summaryItems } from "@/lib/dashboard-summary"
import { makeCamper, makeFacilitator } from "./fixtures"

// Two campers (one on site, one checked out) and two facilitators (one on site, one not arrived).
const records = {
  campers: [makeCamper({ id: "1", camp: "MYF", status: "Checked in" }), makeCamper({ id: "2", camp: "MYF", status: "Checked out", baptised: true })],
  facilitators: [makeFacilitator({ id: "f1", camp: "MYF", status: "Checked in" }), makeFacilitator({ id: "f2", camp: "MYF", status: "Registered" })],
}
const items = summaryItems("all", "e1", { records, openIds: ["e1"] })
const valueOf = (label: string) => items.find(([, itemLabel]) => itemLabel === label)?.[0]

describe("Quick summary", () => {
  it("shows campers, then facilitators, then baptism requests and the total on site last", () => {
    expect(items.map(([, label]) => label)).toEqual([
      "Total registered campers",
      "Campers checked in",
      "Pending arrivals",
      "Registered facilitators",
      "Facilitators checked in",
      "Pending facilitators arrival",
      "Baptism requests",
      "Total campers and facilitators on site",
    ])
  })
  it("counts only people still on site in the total, campers and facilitators together", () => {
    expect(valueOf("Campers checked in")).toBe("2")
    expect(valueOf("Facilitators checked in")).toBe("1")
    expect(valueOf("Total campers and facilitators on site")).toBe("2") // the camper who checked out is not on site
  })
  it("no longer shows spots left", () => {
    expect(items.some(([, label]) => label.includes("spots left"))).toBe(false)
  })
})

// MYF and MYA each have one camper who checked in, and one facilitator on site.
const bothCamps = {
  campers: [
    makeCamper({ id: "m1", camp: "MYF", status: "Checked out" }),
    makeCamper({ id: "m2", camp: "MYA", status: "Checked in" }),
    makeCamper({ id: "m3", camp: "MYA", status: "Registered" }),
  ],
  facilitators: [makeFacilitator({ id: "g1", camp: "MYF", status: "Checked out" }), makeFacilitator({ id: "g2", camp: "MYA", status: "Checked in" })],
}
const labelsAndValues = (closed: ("MYF" | "MYA")[], scope: "all" | "MYF" | "MYA" = "all") =>
  Object.fromEntries(
    summaryItems(scope, "e1", { records: bothCamps, openIds: ["e1"], running: ["MYF", "MYA"], closed }).map(([value, label]) => [label, value])
  )

describe("Quick summary once a camp has closed", () => {
  it("counts who is on site only at the camp still running, and says how many attended the closed one", () => {
    const summary = labelsAndValues(["MYF"])

    expect(summary["Total campers and facilitators on site\n(MYF closed: 2 attended)"]).toBe("2") // the MYA camper and facilitator
  })

  it("counts who attended once every camp in the tab has closed, and calls the ones who never came no-shows", () => {
    const summary = labelsAndValues(["MYF", "MYA"])

    expect(summary["Total campers and facilitators who attended"]).toBe("4")
    expect(summary["No-shows"]).toBe("1")
    expect(summary["Facilitator no-shows"]).toBe("0")
    expect(summary["Pending arrivals"]).toBeUndefined()
  })

  it("does not count the closed camp's campers who never came as pending arrivals while the other camp runs", () => {
    const summary = labelsAndValues(["MYF"])

    expect(summary["Pending arrivals"]).toBe("1") // the MYA camper who has not arrived yet
    expect(labelsAndValues(["MYA"])["Pending arrivals"]).toBe("0")
  })

  it("treats a camp's own tab as closed when that camp is, even while the other one runs", () => {
    expect(labelsAndValues(["MYF"], "MYF")["Total campers and facilitators who attended"]).toBe("2")
    expect(labelsAndValues(["MYF"], "MYA")["Total campers and facilitators on site"]).toBe("2")
  })

  it("ignores a camp the edition does not run", () => {
    const onlyMya = {
      campers: bothCamps.campers.filter((camper) => camper.camp === "MYA"),
      facilitators: bothCamps.facilitators.filter((facilitator) => facilitator.camp === "MYA"),
    }
    const summary = Object.fromEntries(
      summaryItems("all", "e1", { records: onlyMya, openIds: ["e1"], running: ["MYA"], closed: ["MYA"] }).map(([value, label]) => [label, value])
    )

    expect(summary["Total campers and facilitators who attended"]).toBe("2")
  })
})
