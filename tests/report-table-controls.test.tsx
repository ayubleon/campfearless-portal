// @vitest-environment jsdom
import * as React from "react"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { fillBrowserGaps } from "./radix-helpers"
import { makeCamper, makeFacilitator } from "./fixtures"

// The parts the Campers and the Facilitators report have in common, checked on both so they can't drift apart: the Columns menu, the menu at the end of
// each row, and what the table says when it has no rows. The records are the shared lists that sign-in fills; here the test fills them.
const fake = vi.hoisted(() => ({
  access: { canEditCampers: true },
}))

vi.mock("@/lib/supabase", () => ({ supabase: {}, liveMode: true }))
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }) }))
vi.mock("@/components/session/session-provider", () => ({
  useSession: () => ({ userId: "u1", can: (permission: string) => permission !== "edit-campers" || fake.access.canEditCampers, canSeeCamp: () => true }),
}))
vi.mock("@/lib/hydrate", () => ({ hydrateFromServer: vi.fn(), editionsLoaded: () => true, ensureEditionRecords: async () => false }))
vi.mock("@/lib/use-restricted-camps", () => ({ useRestrictedCamps: () => [] }))

import { ReportsScreen } from "@/components/reports/reports"
import { EmptyReportRows } from "@/components/reports/report-table-parts"
import { Table, TableBody } from "@/ui/table"
import { campers, facilitators } from "@/lib/records"
import { currentEditionIds, editions } from "@/lib/editions"

// The page holds the table on screen and a second one that only shows when printing; the one with the "More actions" column is the one on screen.
const onScreenTable = () => within(screen.getAllByRole("table").find((table) => within(table).queryByText("More actions"))!)
// While a menu is open the rest of the page is hidden from role queries, so the headings are read from the page itself.
const columnNames = () =>
  Array.from(document.querySelectorAll("table"))
    .find((table) => table.textContent?.includes("More actions"))!
    .querySelectorAll("th")
const headings = () => Array.from(columnNames()).map((heading) => heading.textContent ?? "")
const openMenu = (trigger: HTMLElement) => fireEvent.keyDown(trigger, { key: "Enter" })

const reports = [
  { tab: "Campers", person: "Anna Akinyi", nobody: "No campers match these filters", search: "Search by name, phone, M-Pesa code" },
  { tab: "Facilitators", person: "Faith Fundi", nobody: "No facilitators match these filters", search: "Search by name, phone" },
]

beforeEach(() => {
  fillBrowserGaps()
  fake.access = { canEditCampers: true }
  editions.splice(0, editions.length, { id: "e1", name: "Test edition", open: true, facilitatorFee: 500, restrictUntilCampDay: false })
  currentEditionIds.splice(0, currentEditionIds.length, "e1")
  campers.splice(0, campers.length, makeCamper({ id: "c1", firstName: "Anna", lastName: "Akinyi", phone: "0711000001" }))
  facilitators.splice(0, facilitators.length, makeFacilitator({ id: "f1", firstName: "Faith", lastName: "Fundi", phone: "0733000001" }))
})

afterEach(cleanup)

describe.each(reports)("the $tab report", ({ tab, person, nobody, search }) => {
  // The tab moves at once; the report follows after the old rows have faded out.
  const showReport = async () => {
    render(<ReportsScreen />)
    fireEvent.mouseDown(screen.getByRole("tab", { name: tab }), { button: 0 })
    fireEvent.keyDown(screen.getByRole("tab", { name: tab }), { key: "Enter" })
    await waitFor(() => expect(onScreenTable().getByText(person)).toBeTruthy())
  }

  it("hides a column when it is unticked in the Columns menu, and brings it back when ticked again", async () => {
    await showReport()
    expect(onScreenTable().getByText(person)).toBeTruthy()
    expect(headings()).toContain("Gender")

    openMenu(screen.getByRole("button", { name: "Columns" }))
    fireEvent.click(await screen.findByRole("menuitemcheckbox", { name: "Gender" }))
    expect(headings()).not.toContain("Gender")
    // The menu stays open so several columns can be changed in one go.
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Gender" }))
    expect(headings()).toContain("Gender")
  })

  it("keeps the columns in their usual order when one that was hidden comes back", async () => {
    await showReport()
    const before = headings()
    openMenu(screen.getByRole("button", { name: "Columns" }))
    fireEvent.click(await screen.findByRole("menuitemcheckbox", { name: "Age" }))
    expect(headings()).not.toEqual(before)
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Age" }))
    expect(headings()).toEqual(before)
  })

  it("offers Edit details and View activity at the end of a row to someone who may edit", async () => {
    await showReport()
    openMenu(onScreenTable().getByRole("button", { name: "More actions" }))
    expect(await screen.findByRole("menuitem", { name: "Edit details" })).toBeTruthy()
    expect(screen.getByRole("menuitem", { name: "View activity" }).getAttribute("href")).toBe(`/audit-log?q=${encodeURIComponent(person)}`)
  })

  it("offers only View activity to someone who may not edit", async () => {
    fake.access.canEditCampers = false
    await showReport()
    openMenu(onScreenTable().getByRole("button", { name: "More actions" }))
    expect(await screen.findByRole("menuitem", { name: "View activity" })).toBeTruthy()
    expect(screen.queryByRole("menuitem", { name: "Edit details" })).toBeNull()
  })

  it("opens the edit form for the person when Edit details is chosen", async () => {
    await showReport()
    openMenu(onScreenTable().getByRole("button", { name: "More actions" }))
    fireEvent.click(await screen.findByRole("menuitem", { name: "Edit details" }))
    expect(await screen.findByRole("dialog")).toBeTruthy()
  })

  it("says nobody matches, with a way to clear the search, when the search finds no one", async () => {
    await showReport()
    fireEvent.change(screen.getByLabelText(search), { target: { value: "zzz" } })
    expect(screen.getByText(new RegExp(nobody))).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))
    expect(onScreenTable().getByText(person)).toBeTruthy()
  })
})

describe("the rows shown when a report table is empty", () => {
  const showEmpty = (props: Partial<React.ComponentProps<typeof EmptyReportRows>>) => {
    const onClear = vi.fn()
    render(
      <Table>
        <TableBody>
          <EmptyReportRows columnCount={5} loading={false} nothingMatches noun="campers" restrictedCamps={[]} onClear={onClear} {...props} />
        </TableBody>
      </Table>
    )
    return onClear
  }

  it("says the records are loading while an older edition is still being read", () => {
    showEmpty({ loading: true })
    expect(screen.getByText("Loading the records for this edition...")).toBeTruthy()
    expect(screen.queryByText(/match these filters/)).toBeNull()
  })

  it("names who nobody matches, and clears the filters when asked", () => {
    const onClear = showEmpty({ noun: "facilitators" })
    expect(screen.getByText(/No facilitators match these filters/)).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))
    expect(onClear).toHaveBeenCalledTimes(1)
  })

  it("explains that access opens on camp day when matching people are only being held back", () => {
    showEmpty({ nothingMatches: false, restrictedCamps: ["MYF"] })
    expect(screen.getByText("Access to the system will be granted on camp day.")).toBeTruthy()
    expect(screen.queryByText(/match these filters/)).toBeNull()
  })
})
