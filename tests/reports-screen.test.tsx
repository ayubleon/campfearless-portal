// @vitest-environment jsdom
import * as React from "react"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { chooseFromSelect, fillBrowserGaps } from "./radix-helpers"
import { makeCamper } from "./fixtures"

// The Campers report, run the way staff use it: look people up, keep medical details to the roles that may see them, keep a camp's campers from people
// who may not see that camp, and read the records again when Refresh is pressed. The records are the shared list that sign-in fills; here the test fills it.
const fake = vi.hoisted(() => ({
  hydrateFromServer: vi.fn(),
  access: { canViewMedical: true, camps: ["MYF", "MYA"] },
  toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() },
}))

vi.mock("@/lib/supabase", () => ({ supabase: {}, liveMode: true }))
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), fake.toast) }))
vi.mock("@/components/session/session-provider", () => ({
  useSession: () => ({
    userId: "u1",
    can: (permission: string) => permission !== "view-medical" || fake.access.canViewMedical,
    canSeeCamp: (camp: string) => fake.access.camps.includes(camp),
  }),
}))
vi.mock("@/lib/hydrate", () => ({ hydrateFromServer: fake.hydrateFromServer, editionsLoaded: () => true, ensureEditionRecords: async () => false }))
vi.mock("@/lib/use-restricted-camps", () => ({ useRestrictedCamps: () => [] }))

import { ReportsScreen } from "@/components/reports/reports"
import { campers } from "@/lib/records"
import { currentEditionIds, editions } from "@/lib/editions"

// The page holds the table on screen and a second one that only shows when printing; the one with the "More actions" column is the one on screen.
const onScreenTable = () => within(screen.getAllByRole("table").find((table) => within(table).queryByText("More actions"))!)
const rows = () =>
  onScreenTable()
    .queryAllByRole("row")
    .slice(1)
    .map((row) => row.textContent ?? "")

beforeEach(() => {
  fillBrowserGaps()
  Object.values(fake.toast).forEach((spy) => spy.mockReset())
  fake.access = { canViewMedical: true, camps: ["MYF", "MYA"] }
  fake.hydrateFromServer.mockReset().mockResolvedValue(undefined)
  editions.splice(0, editions.length, { id: "e1", name: "Test edition", open: true, facilitatorFee: 500, restrictUntilCampDay: false })
  currentEditionIds.splice(0, currentEditionIds.length, "e1")
  campers.splice(
    0,
    campers.length,
    makeCamper({ id: "c1", firstName: "Anna", lastName: "Akinyi", phone: "0711000001", camp: "MYF", medical: "Asthma" }),
    makeCamper({ id: "c2", firstName: "Brian", lastName: "Barasa", phone: "0711000002", camp: "MYA", age: 20, medical: "" })
  )
})

afterEach(cleanup)

describe("finding people", () => {
  it("lists the registered campers of the open edition", () => {
    render(<ReportsScreen />)

    expect(rows()).toHaveLength(2)
    expect(onScreenTable().getByText("Anna Akinyi")).toBeTruthy()
    expect(onScreenTable().getByText("Brian Barasa")).toBeTruthy()
  })

  it("narrows the list by name or phone number as the person types", () => {
    render(<ReportsScreen />)
    const search = screen.getByLabelText("Search by name, phone, M-Pesa code")

    fireEvent.change(search, { target: { value: "brian" } })
    expect(rows()).toHaveLength(1)
    expect(onScreenTable().queryByText("Anna Akinyi")).toBeNull()

    fireEvent.change(search, { target: { value: "0711000001" } })
    expect(onScreenTable().getByText("Anna Akinyi")).toBeTruthy()
    expect(onScreenTable().queryByText("Brian Barasa")).toBeNull()
  })

  it("says so, with a way to clear the search, when nobody matches", () => {
    render(<ReportsScreen />)

    fireEvent.change(screen.getByLabelText("Search by name, phone, M-Pesa code"), { target: { value: "zzz" } })

    expect(screen.getByText(/No campers match these filters/)).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))
    expect(onScreenTable().getByText("Anna Akinyi")).toBeTruthy()
  })

  it("offers Clear filters only while a filter is in use, and marks that filter", async () => {
    render(<ReportsScreen />)
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull()

    await chooseFromSelect(screen.getByRole("combobox", { name: "Gender" }), "Male")

    expect(screen.getByRole("combobox", { name: "Gender" }).hasAttribute("data-active")).toBe(true)
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull()
    expect(screen.getByRole("combobox", { name: "Gender" }).hasAttribute("data-active")).toBe(false)
  })
})

describe("who may see medical details", () => {
  it("shows medical or special needs as one column to a role that may view it", () => {
    render(<ReportsScreen />)

    expect(onScreenTable().getByText("Medical or special needs")).toBeTruthy()
    expect(onScreenTable().queryByText("Special needs")).toBeNull()
    expect(onScreenTable().getByText("Asthma")).toBeTruthy()
  })

  it("leaves the medical details out of the screen entirely for a role that may not", () => {
    fake.access.canViewMedical = false
    render(<ReportsScreen />)

    expect(onScreenTable().queryByText("Medical or special needs")).toBeNull()
    expect(onScreenTable().queryByText("Special needs")).toBeNull()
    expect(onScreenTable().queryByText("Asthma")).toBeNull()
    expect(onScreenTable().getByText("Anna Akinyi")).toBeTruthy()
  })
})

describe("a person who can see only one camp", () => {
  it("is shown that camp's campers and not the other camp's", () => {
    fake.access.camps = ["MYA"]
    render(<ReportsScreen />)

    expect(onScreenTable().getByText("Brian Barasa")).toBeTruthy()
    expect(onScreenTable().queryByText("Anna Akinyi")).toBeNull()
  })
})

describe("the Refresh button", () => {
  it("reads the records again and shows a camper who registered since", async () => {
    fake.hydrateFromServer.mockImplementation(async () => {
      campers.push(makeCamper({ id: "c3", firstName: "Cathy", lastName: "Chebet", phone: "0711000003" }))
    })
    render(<ReportsScreen />)
    expect(onScreenTable().queryByText("Cathy Chebet")).toBeNull()

    fireEvent.click(screen.getByRole("button", { name: "Refresh the reports" }))

    await waitFor(() => expect(onScreenTable().getByText("Cathy Chebet")).toBeTruthy())
    expect(fake.hydrateFromServer).toHaveBeenCalledWith(["records"], { fresh: true })
  })

  it("keeps what is on screen and says so when the records cannot be read", async () => {
    fake.hydrateFromServer.mockRejectedValue(new Error("Failed to fetch"))
    render(<ReportsScreen />)

    fireEvent.click(screen.getByRole("button", { name: "Refresh the reports" }))

    await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("Failed to refresh the reports. Something went wrong on our end. Please try again."))
    expect(onScreenTable().getByText("Anna Akinyi")).toBeTruthy()
  })
})
