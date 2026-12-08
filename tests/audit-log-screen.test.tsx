// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { chooseFromSelect, fillBrowserGaps } from "./radix-helpers"

// The Audit log as staff use it: the newest entries load first, more load on request, the search and filters are answered by the database (so
// the screen sends them along), and a refusal or an unreadable answer is told to the person. The database is stood in for by a list of entries
// it pages through the way audit_entries_page does.
const fake = vi.hoisted(() => ({ rpcCall: vi.fn(), toast: { error: vi.fn() } }))

vi.mock("@/lib/supabase", () => ({ supabase: {}, liveMode: true }))
vi.mock("sonner", () => ({ toast: fake.toast }))
vi.mock("@/lib/api", async (original) => ({ ...(await original<typeof import("@/lib/api")>()), rpcCall: fake.rpcCall }))

import { AuditLogScreen } from "@/components/audit-log/audit-log"
import { currentEditionIds, editions } from "@/lib/editions"

type StoredEntry = {
  id: string
  at: string
  user: string
  removed: boolean
  action: string
  area: string
  camp: string | null
  edition: string | null
  subject: string
  summary: string | null
  changes: { label: string; from: string; to: string }[]
}

const entry = (number: number, overrides: Partial<StoredEntry> = {}): StoredEntry => ({
  id: `a${number}`,
  at: "2026-11-10T09:00:00.000Z",
  user: `Staff ${number}`,
  removed: false,
  action: `Action ${number}`,
  area: "campers",
  camp: "MYF",
  edition: null,
  subject: `Subject ${number}`,
  summary: null,
  changes: [],
  ...overrides,
})

const answerWith = (stored: StoredEntry[]) =>
  fake.rpcCall.mockImplementation(async (_name: string, args: { p_offset: number; p_size: number }) => ({
    data: { ok: true, total: stored.length, entries: stored.slice(args.p_offset, args.p_offset + args.p_size) },
    error: null,
  }))
const lastRequest = () => fake.rpcCall.mock.calls.at(-1)![1] as Record<string, unknown>
const rowsOnScreen = () =>
  screen
    .queryAllByRole("row")
    .filter((row) => row.getAttribute("aria-busy") !== "true")
    .slice(1)

beforeEach(() => {
  fillBrowserGaps()
  fake.rpcCall.mockReset()
  fake.toast.error.mockReset()
  editions.splice(0, editions.length, { id: "e1", name: "Test edition", open: true, facilitatorFee: 500, restrictUntilCampDay: false })
  currentEditionIds.splice(0, currentEditionIds.length, "e1")
})

afterEach(cleanup)

describe("reading the log", () => {
  it("shows the newest page and how many entries there are in all", async () => {
    answerWith(Array.from({ length: 25 }, (_, index) => entry(index + 1)))
    render(<AuditLogScreen />)

    await waitFor(() => expect(rowsOnScreen()).toHaveLength(10))
    expect(screen.getByText("Showing 10 of 25 entries")).toBeTruthy()
    expect(fake.rpcCall).toHaveBeenCalledWith("audit_entries_page", expect.objectContaining({ p_offset: 0, p_size: 10, p_sort: "when", p_dir: "desc" }))
  })

  it("adds the next ten when Load more is pressed, until every entry is shown", async () => {
    answerWith(Array.from({ length: 25 }, (_, index) => entry(index + 1)))
    render(<AuditLogScreen />)
    await waitFor(() => expect(rowsOnScreen()).toHaveLength(10))

    fireEvent.click(screen.getByRole("button", { name: "Load more" }))
    await waitFor(() => expect(rowsOnScreen()).toHaveLength(20))
    expect(lastRequest()).toMatchObject({ p_offset: 10 })

    fireEvent.click(screen.getByRole("button", { name: "Load more" }))
    await waitFor(() => expect(rowsOnScreen()).toHaveLength(25))
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull()
    expect(screen.getByText("Showing 25 of 25 entries")).toBeTruthy()
  })

  it("shows a single change on the row and opens a list of every change when there are several", async () => {
    answerWith([
      entry(1, { subject: "Jane Wanjiru", changes: [{ label: "Phone", from: "0711", to: "0722" }] }),
      entry(2, {
        subject: "Brian Barasa",
        changes: [
          { label: "Age", from: "15", to: "16" },
          { label: "Camp", from: "MYF", to: "MYA" },
        ],
      }),
    ])
    render(<AuditLogScreen />)

    await waitFor(() => expect(screen.getByText("Jane Wanjiru")).toBeTruthy())
    expect(screen.getByText(/Phone 0711 →/)).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "2 changes" }))
    const details = within(screen.getByRole("dialog"))
    expect(details.getByText("Age")).toBeTruthy()
    expect(details.getByText("Camp")).toBeTruthy()
  })

  it("says so, with a way to clear the filters, when nothing matches", async () => {
    answerWith([])
    render(<AuditLogScreen />)

    await waitFor(() => expect(screen.getByText(/No entries match these filters/)).toBeTruthy())
    expect(screen.getByRole("button", { name: "Clear filters" })).toBeTruthy()
  })
})

describe("searching and filtering", () => {
  it("sends the search to the database once typing pauses, and starts again from the newest page", async () => {
    answerWith(Array.from({ length: 12 }, (_, index) => entry(index + 1)))
    render(<AuditLogScreen />)
    await waitFor(() => expect(rowsOnScreen()).toHaveLength(10))

    fireEvent.change(screen.getByLabelText("Search by user, camper name, action"), { target: { value: "jane" } })

    await waitFor(() => expect(lastRequest()).toMatchObject({ p_search: "jane", p_offset: 0 }))
  })

  it("sends the chosen camp and kind of action", async () => {
    answerWith([entry(1)])
    render(<AuditLogScreen />)
    await waitFor(() => expect(rowsOnScreen()).toHaveLength(1))

    chooseFromSelect(screen.getByRole("combobox", { name: "Camp" }), "MYA")
    await waitFor(() => expect(lastRequest()).toMatchObject({ p_camp: "MYA" }))

    chooseFromSelect(screen.getByRole("combobox", { name: "Action" }), "Sign-in")
    await waitFor(() => expect(lastRequest()).toMatchObject({ p_camp: "MYA", p_area: "sign-in" }))
  })

  it("asks only for the last 7 days when that is chosen", async () => {
    answerWith([entry(1)])
    render(<AuditLogScreen />)
    await waitFor(() => expect(rowsOnScreen()).toHaveLength(1))

    chooseFromSelect(screen.getByRole("combobox", { name: "When" }), "Last 7 days")

    await waitFor(() => expect(lastRequest().p_from).not.toBeNull())
    expect(lastRequest().p_to).toBeNull()
  })

  it("sorts on the database when a column heading is pressed", async () => {
    answerWith([entry(1), entry(2)])
    render(<AuditLogScreen />)
    await waitFor(() => expect(rowsOnScreen()).toHaveLength(2))

    fireEvent.click(screen.getByRole("button", { name: /^User/ }))

    await waitFor(() => expect(lastRequest()).toMatchObject({ p_sort: "user", p_dir: "asc" }))
  })
})

describe("when the log cannot be loaded", () => {
  it("passes on the database's reason when the person may not view the audit log", async () => {
    fake.rpcCall.mockResolvedValue({ data: { ok: false, message: "You don't have access to the audit log." }, error: null })
    render(<AuditLogScreen />)

    await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("You don't have access to the audit log."))
  })

  it("says it could not load when the answer is not what the portal expects", async () => {
    fake.rpcCall.mockResolvedValue({ data: { ok: true, total: "many", entries: [] }, error: null })
    render(<AuditLogScreen />)

    await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("Failed to load the audit log. Something went wrong on our end. Please try again."))
  })

  it("says it could not load when the database cannot be reached", async () => {
    fake.rpcCall.mockResolvedValue({ data: null, error: new Error("Failed to fetch") })
    render(<AuditLogScreen />)

    await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("Failed to load the audit log. Something went wrong on our end. Please try again."))
  })
})
