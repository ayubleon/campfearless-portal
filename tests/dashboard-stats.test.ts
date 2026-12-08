import { describe, expect, it } from "vitest"

import { statsFor, statsForEdition } from "@/lib/dashboard-stats"
import { makeCamper, makeFacilitator } from "./fixtures"

// MYF: 4 campers (one walk-in checked in, two online checked in, one checked out). MYA: 2 campers (one waiver in advance, not arrived).
const campers = [
  makeCamper({ id: "1", camp: "MYF", status: "Checked in", channel: "Walk-in", gender: "Male" }),
  makeCamper({ id: "2", camp: "MYF", status: "Checked in", gender: "Female", baptised: true }),
  makeCamper({ id: "3", camp: "MYF", status: "Checked in", gender: "Female" }),
  makeCamper({ id: "4", camp: "MYF", status: "Checked out", gender: "Male" }),
  makeCamper({
    id: "5",
    camp: "MYA",
    status: "Registered",
    channel: "Walk-in",
    gender: "Female",
    waiver: { issuedAt: new Date(), issuedById: "u1", source: "In advance" },
    baptised: true,
  }),
  makeCamper({ id: "6", camp: "MYA", status: "Registered", gender: "Male" }),
]
const facilitators = [makeFacilitator({ id: "f1", camp: "MYF" }), makeFacilitator({ id: "f2", camp: "MYA" }), makeFacilitator({ id: "f3", camp: "Both" })]
const source = { campers, facilitators }

describe("dashboard counts once a camp has closed", () => {
  const stats = statsForEdition("e1", source, ["e1"])
  const myaClosed = { running: ["MYF", "MYA"] as ("MYF" | "MYA")[], closed: ["MYA"] as ("MYF" | "MYA")[] }

  it("moves the closed camp's campers who never arrived from pending arrivals to no-shows, without changing the total registered", () => {
    const all = statsFor("all", stats, myaClosed)

    expect(all.pendingArrivals).toBe(0) // MYF is still running and everyone registered there has arrived
    expect(all.noShows).toBe(2) // both MYA campers never came
    expect(all.showsNoShows).toBe(true)
    expect(all.registered).toBe(6)
  })

  it("keeps a running camp's tab free of no-shows", () => {
    const myf = statsFor("MYF", stats, myaClosed)

    expect(myf.noShows).toBe(0)
    expect(myf.showsNoShows).toBe(false)
  })

  it("counts facilitators serving Both as pending until every running camp has closed", () => {
    expect(statsFor("all", stats, myaClosed).facilitatorsNoShows).toBe(1) // the MYA-only facilitator
    expect(statsFor("all", stats, myaClosed).facilitatorsPendingArrivals).toBe(2) // MYF-only and Both

    const bothClosed = statsFor("all", stats, { running: ["MYF", "MYA"], closed: ["MYF", "MYA"] })
    expect(bothClosed.facilitatorsPendingArrivals).toBe(0)
    expect(bothClosed.facilitatorsNoShows).toBe(3)
  })
})

describe("dashboard counts (open edition)", () => {
  const all = statsFor("all", statsForEdition("e1", source, ["e1"]))

  it("counts registered, desk registrations and baptism requests", () => {
    expect(all.registered).toBe(6)
    expect(all.walkIn).toBe(1) // the in-advance waiver is not a desk registration
    expect(all.baptismRequests).toBe(2)
  })
  it("works out pending arrivals and present on site from the raw counts", () => {
    expect(all.checkedIn).toBe(4)
    expect(all.pendingArrivals).toBe(2) // registered 6 - checked in 4
    expect(all.checkedOut).toBe(1)
    expect(all.present).toBe(3) // checked in 4 - checked out 1
  })
  it("always splits the people on site into male plus female", () => {
    expect(all.male + all.female).toBe(all.present)
  })
  it("splits every registered camper into male plus female, whether or not they have arrived", () => {
    expect(all.registeredMale).toBe(3)
    expect(all.registeredFemale).toBe(3)
    expect(all.registeredMale + all.registeredFemale).toBe(all.registered)
    const myf = statsFor("MYF", statsForEdition("e1", source, ["e1"]))
    expect(myf.registeredMale).toBe(2)
    expect(myf.registeredFemale).toBe(2)
  })
  it("counts a facilitator who serves Both in each camp tab and once in total", () => {
    const stats = statsForEdition("e1", source, ["e1"])
    expect(statsFor("MYF", stats).facilitators).toBe(2) // MYF only + Both
    expect(statsFor("MYA", stats).facilitators).toBe(2) // MYA only + Both
    expect(statsFor("all", stats).facilitators).toBe(3)
  })
  it("scopes everything to one camp when a camp tab is chosen", () => {
    const myf = statsFor("MYF", statsForEdition("e1", source, ["e1"]))
    expect(myf.registered).toBe(4)
    expect(myf.present).toBe(3)
  })
})

describe("dashboard counts (closed edition)", () => {
  it("counts everyone who attended as present and nobody as checked out", () => {
    const closed = statsFor("all", statsForEdition("e1", source, [])) // no open editions
    expect(closed.checkedOut).toBe(0)
    expect(closed.present).toBe(closed.checkedIn)
    expect(closed.male + closed.female).toBe(closed.present)
  })
})

describe("another edition", () => {
  it("is empty, not mixed in", () => {
    expect(statsFor("all", statsForEdition("other", source, ["e1"])).registered).toBe(0)
  })
})

describe("facilitator check-ins", () => {
  // MYF: one on site. MYA: one who left with an exit permit. Both: one not arrived yet.
  const checkInSource = {
    campers: [],
    facilitators: [
      makeFacilitator({ id: "f1", camp: "MYF", status: "Checked in" }),
      makeFacilitator({ id: "f2", camp: "MYA", status: "Checked out" }),
      makeFacilitator({ id: "f3", camp: "Both", status: "Registered" }),
    ],
  }

  it("counts checked in, pending, checked out and present, the same way as campers", () => {
    const all = statsFor("all", statsForEdition("e1", checkInSource, ["e1"]))
    expect(all.facilitatorsCheckedIn).toBe(2) // includes the one who has since left
    expect(all.facilitatorsPendingArrivals).toBe(1)
    expect(all.facilitatorsCheckedOut).toBe(1)
    expect(all.facilitatorsPresent).toBe(1)
  })
  it("counts a facilitator who serves Both in each camp tab", () => {
    const stats = statsForEdition("e1", checkInSource, ["e1"])
    expect(statsFor("MYF", stats).facilitatorsPendingArrivals).toBe(1) // the Both facilitator
    expect(statsFor("MYA", stats).facilitatorsPendingArrivals).toBe(1)
    expect(statsFor("MYA", stats).facilitatorsPresent).toBe(0)
  })
  it("counts nobody as checked out once the edition is closed", () => {
    const closed = statsFor("all", statsForEdition("e1", checkInSource, []))
    expect(closed.facilitatorsCheckedOut).toBe(0)
    expect(closed.facilitatorsPresent).toBe(closed.facilitatorsCheckedIn)
  })
})
