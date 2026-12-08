// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { act } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("@/components/session/session-provider", () => ({ useSession: () => ({ can: () => true }) }))

import { RosterCard } from "@/components/dashboard/roster-card"
import type { CampId } from "@/lib/camp-data"
import type { RosterCamper } from "@/lib/roster-camper"

afterEach(cleanup)

const searchLabel = "Search by name, phone, M-Pesa code"
const pageSize = 10

function makeCamper(name: string, overrides: Partial<RosterCamper> = {}): RosterCamper {
  return {
    id: name,
    name,
    ageLine: "Age: 16 - Male",
    contactFirstName: "Parent",
    contactLastName: "",
    contactName: "Parent",
    contactPhone: "0700000000",
    contactRelationship: "Parent",
    phone: "0711111111",
    campus: "Karen",
    status: "Registered",
    medical: "-",
    camp: "MYF",
    waived: false,
    mpesaCode: "",
    age: 16,
    gender: "Male",
    baptised: false,
    role: "Camper",
    team: "",
    phoneTaken: false,
    phoneItems: "",
    ...overrides,
  }
}

function renderCard(campers: RosterCamper[], statusOf = (_id: string, camper: RosterCamper) => camper.status, camps: CampId[] = ["MYF", "MYA"]) {
  const props = {
    campers,
    cancelledIds: new Set<string>(),
    camps,
    statusOf,
    exitPermitTimes: {},
    pending: false,
    activeId: null,
    hasPhone: (id: string) => campers.find((camper) => camper.id === id)?.phoneTaken ?? false,
    onTogglePhone: vi.fn(),
    phoneItemsOf: (id: string) => campers.find((camper) => camper.id === id)?.phoneItems ?? "",
    onSavePhoneItems: vi.fn(async () => true),
    onCheckIn: vi.fn(),
    onStartExitPermit: vi.fn(),
    onContact: vi.fn(),
    onCancelRegistration: vi.fn(),
    onMove: vi.fn(),
    onChangeTeam: vi.fn(),
    onEdit: vi.fn(),
    onUndo: vi.fn(),
  }
  const view = render(<RosterCard {...props} />)
  return { view, props, showAgain: (next: RosterCamper[]) => view.rerender(<RosterCard {...props} campers={next} />) }
}

const chooseCamp = (camp: string) => {
  fireEvent.click(screen.getByRole("combobox", { name: "Camp" }))
  fireEvent.click(screen.getByRole("option", { name: camp }))
}

const rowNames = () =>
  screen
    .queryAllByRole("row")
    .slice(1)
    .map((row) => row.textContent ?? "")

describe("roster card when a refreshed roster arrives", () => {
  it("keeps the search the person typed and shows the new roster through it", () => {
    const { showAgain } = renderCard([makeCamper("Alex One"), makeCamper("Beth Two")])
    fireEvent.change(screen.getByLabelText(searchLabel), { target: { value: "Alex" } })
    expect(rowNames()).toHaveLength(1)

    showAgain([makeCamper("Alex One"), makeCamper("Alexa Three"), makeCamper("Beth Two")])

    expect((screen.getByLabelText(searchLabel) as HTMLInputElement).value).toBe("Alex")
    expect(rowNames().map((text) => text.includes("Alexa Three") || text.includes("Alex One"))).toEqual([true, true])
  })

  it("shows a status change that came with the refreshed roster", () => {
    const { showAgain } = renderCard([makeCamper("Alex One", { status: "Registered" })])
    expect(rowNames()[0]).toContain("Registered")

    showAgain([makeCamper("Alex One", { status: "Checked in" })])

    expect(rowNames()[0]).toContain("Checked in")
  })
})

describe("roster card camp filter", () => {
  const mixedCamps = [
    makeCamper("Faith Myf", { camp: "MYF" }),
    makeCamper("Mary Mya", { camp: "MYA" }),
    makeCamper("Both Facilitator", { camp: "Both", role: "Facilitator", team: "Kitchen" }),
  ]

  it("starts on All camps, showing every camper and which camp each is in", () => {
    renderCard(mixedCamps)
    expect(rowNames()).toHaveLength(3)
    expect(screen.getByRole("button", { name: "Camp" })).toBeTruthy()
  })

  it("narrows to one camp, keeping facilitators who serve both", async () => {
    renderCard(mixedCamps)
    chooseCamp("MYF")

    // The rows follow the filter once the old ones have faded out.
    await waitFor(() => expect(rowNames().join(" ")).not.toContain("Mary Mya"))
    const names = rowNames().join(" ")
    expect(names).toContain("Faith Myf")
    expect(names).toContain("Both Facilitator")
  })

  it("has no camp filter or Camp column when there is only one camp", () => {
    renderCard(mixedCamps.slice(0, 1), undefined, ["MYF"])
    expect(screen.queryByRole("combobox", { name: "Camp" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Camp" })).toBeNull()
  })

  it("goes back to the first page when the camp changes", async () => {
    const manyCampers = Array.from({ length: pageSize + 2 }, (_, index) => makeCamper(`Camper ${String(index).padStart(2, "0")}`))
    renderCard(manyCampers)
    fireEvent.click(screen.getByLabelText("Go to next page"))
    expect(screen.getByText("Page 2 of 2")).toBeTruthy()

    chooseCamp("MYF")

    await waitFor(() => expect(screen.getByText("Page 1 of 2")).toBeTruthy())
  })
})

describe("roster card motion", () => {
  it("lets a cancelled row fade and fold away for a moment before it is gone", () => {
    vi.useFakeTimers()
    const { view, props } = renderCard([makeCamper("Alex One"), makeCamper("Beth Two")])
    view.rerender(<RosterCard {...props} cancelledIds={new Set(["Alex One"])} />)

    expect(rowNames()).toHaveLength(2)
    expect(screen.getByText("Alex One").closest("tr")?.className).toContain("row-leaving")

    act(() => {
      vi.advanceTimersByTime(600)
    })
    expect(rowNames()).toHaveLength(1)
    vi.useRealTimers()
  })

  it("pops a status badge that changed, but not one that was already like that", () => {
    vi.useFakeTimers()
    let status = "Registered"
    const { view, props } = renderCard([makeCamper("Alex One")], () => status)
    expect(screen.getByText("Registered").className).not.toContain("badge-pop")

    status = "Checked in"
    view.rerender(<RosterCard {...props} statusOf={() => status} />)
    expect(screen.getByText("Checked in").className).toContain("badge-pop")

    act(() => {
      vi.advanceTimersByTime(600)
    })
    expect(screen.getByText("Checked in").className).not.toContain("badge-pop")
    vi.useRealTimers()
  })
})

describe("roster card search", () => {
  it("finds a camper with a middle name by first name and surname", () => {
    renderCard([makeCamper("Mary Wanjiku Kamau"), makeCamper("Mary Otieno")])
    fireEvent.change(screen.getByLabelText(searchLabel), { target: { value: "Mary Kamau" } })
    expect(rowNames()).toHaveLength(1)
    expect(rowNames()[0]).toContain("Mary Wanjiku Kamau")
  })

  it("says when a filter hides a match, and Show them brings it back while keeping the search", () => {
    renderCard([makeCamper("Mary Wanjiku Kamau", { status: "Checked in" }), makeCamper("Mary Otieno", { status: "Registered" })])
    fireEvent.change(screen.getByLabelText(searchLabel), { target: { value: "Mary" } })
    fireEvent.click(screen.getByRole("combobox", { name: "Status" }))
    fireEvent.click(screen.getByRole("option", { name: "Registered" }))
    expect(rowNames()).toHaveLength(1)
    expect(screen.getByText(/1 more match is hidden by your filters/)).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "Show them" }))

    expect(rowNames()).toHaveLength(2)
    expect((screen.getByLabelText(searchLabel) as HTMLInputElement).value).toBe("Mary")
  })

  it("searches both camps until a camp is chosen, then respects the camp filter like the others", async () => {
    renderCard([makeCamper("Mary Mya", { camp: "MYA" }), makeCamper("Mary Myf", { camp: "MYF" })])
    fireEvent.change(screen.getByLabelText(searchLabel), { target: { value: "Mary" } })
    expect(rowNames()).toHaveLength(2)

    chooseCamp("MYF")

    await waitFor(() => expect(rowNames()).toHaveLength(1))
    expect(rowNames()[0]).toContain("Mary Myf")
    expect(screen.getByText(/1 more match is hidden by your filters/)).toBeTruthy()
  })
})

describe("roster card Clear filters", () => {
  it("is offered only while a filter is in use, and puts every filter back", async () => {
    renderCard([makeCamper("Mary Mya", { camp: "MYA" }), makeCamper("Mary Myf", { camp: "MYF" })])
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull()

    chooseCamp("MYF")
    await waitFor(() => expect(rowNames()).toHaveLength(1))
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))

    await waitFor(() => expect(rowNames()).toHaveLength(2))
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull()
  })

  it("leaves the search as it is", async () => {
    renderCard([makeCamper("Mary Mya", { camp: "MYA" }), makeCamper("Peter Myf", { camp: "MYF" })])
    fireEvent.change(screen.getByLabelText(searchLabel), { target: { value: "Mary" } })
    chooseCamp("MYF")

    // With nobody left to show, the table's own "Clear filters" link also appears; the one beside the filters comes first.
    fireEvent.click((await screen.findAllByRole("button", { name: "Clear filters" }))[0])

    await waitFor(() => expect(rowNames()).toHaveLength(1))
    expect(rowNames()[0]).toContain("Mary Mya")
    expect((screen.getByLabelText(searchLabel) as HTMLInputElement).value).toBe("Mary")
  })
})

// Tapping the Phone tag lists what the camper handed in, and Edit list changes it in place.
describe("the Phone tag", () => {
  const amina = () => makeCamper("Amina Moyo", { status: "Checked in", phoneTaken: true, phoneItems: "Iphone 12 pro\nOraimo powerbank" })

  it("lists what was handed in", () => {
    renderCard([amina()])
    fireEvent.click(screen.getByRole("button", { name: "What Amina Moyo handed in" }))
    expect(screen.getByText("Iphone 12 pro")).toBeTruthy()
    expect(screen.getByText("Oraimo powerbank")).toBeTruthy()
  })

  it("says so when nothing was listed", () => {
    renderCard([makeCamper("Beth Moyo", { status: "Checked in", phoneTaken: true })])
    fireEvent.click(screen.getByRole("button", { name: "What Beth Moyo handed in" }))
    expect(screen.getByText("No items listed.")).toBeTruthy()
  })

  it("saves an edited list, and blocks one that is too long", async () => {
    const { props } = renderCard([amina()])
    fireEvent.click(screen.getByRole("button", { name: "What Amina Moyo handed in" }))
    fireEvent.click(screen.getByRole("button", { name: "Edit list" }))
    const field = screen.getByLabelText("Items handed in")
    fireEvent.change(field, { target: { value: "x".repeat(61) } })
    expect(screen.getByText("Keep each item to 60 characters or fewer.")).toBeTruthy()
    expect((screen.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(field, { target: { value: "Iphone 12 pro\nWhite cable" } })
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(props.onSavePhoneItems).toHaveBeenCalledWith(expect.objectContaining({ id: "Amina Moyo" }), "Iphone 12 pro\nWhite cable"))
    await waitFor(() => expect(screen.queryByLabelText("Items handed in")).toBeNull())
  })

  it("has no Edit list once the camper has left", () => {
    renderCard([makeCamper("Amina Moyo", { status: "Checked out", phoneTaken: true, phoneItems: "Iphone 12 pro" })])
    fireEvent.click(screen.getByRole("button", { name: "What Amina Moyo handed in" }))
    expect(screen.queryByRole("button", { name: "Edit list" })).toBeNull()
  })
})

describe("a name typed with a slip", () => {
  it("shows the closest names when nobody matches exactly, and says so", () => {
    renderCard([makeCamper("Faith Mutiso"), makeCamper("Peter Otieno")])
    fireEvent.change(screen.getByLabelText(searchLabel), { target: { value: "Faith Mutsio" } })
    expect(screen.getByText("No exact match. Showing the closest names.")).toBeTruthy()
    expect(screen.getByText("Faith Mutiso")).toBeTruthy()
    expect(screen.queryByText("Peter Otieno")).toBeNull()
  })

  it("shows only exact matches when there are some", () => {
    renderCard([makeCamper("Mary Wanjiku"), makeCamper("Mark Kamau")])
    fireEvent.change(screen.getByLabelText(searchLabel), { target: { value: "Mary" } })
    expect(screen.queryByText("No exact match. Showing the closest names.")).toBeNull()
    expect(screen.queryByText("Mark Kamau")).toBeNull()
  })
})
