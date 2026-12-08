// @vitest-environment jsdom
import * as React from "react"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { chooseFromSelect, fillBrowserGaps } from "./radix-helpers"

// The Discounts screen, run the way a Super admin uses it: see who registered with a code, make a batch of codes for a campus, look inside a batch and
// void a code. The database is "connected" but stood in for by a small fake, so nothing here reaches Supabase. A person without the right to manage
// codes must see the campers but never the codes themselves.
const fake = vi.hoisted(() => ({
  rpcCall: vi.fn(),
  rpcOk: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() },
  permissions: new Set<string>(),
}))

vi.mock("@/lib/supabase", () => ({ supabase: {}, liveMode: true }))
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), fake.toast) }))
vi.mock("@/components/session/session-provider", () => ({
  useSession: () => ({ can: (permission: string) => fake.permissions.has(permission), isSuperAdmin: true, canSeeCamp: () => true }),
}))
vi.mock("@/components/common/edition-scope", () => ({ EditionScope: ({ children }: { children: React.ReactNode }) => <>{children}</> }))
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  rpcCall: fake.rpcCall,
  rpcOk: fake.rpcOk,
  callApi: async (action: () => unknown) => action(),
}))

import { DiscountsScreen } from "@/components/discounts/discounts"
import { campRecord } from "@/lib/camp-data"
import { campusesByNetwork, campusMeta } from "@/lib/campuses"
import { forgetCached } from "@/lib/page-cache"
import { TooltipProvider } from "@/ui/tooltip"

const manageCodes = "manage-discount-codes"
const searchLabel = "Search by name, campus or code"
type WaivedRow = {
  id: string
  name: string
  age: number
  gender: string
  camp: string
  campus: string
  percent: number
  code: string | null
  registeredAt: string
  arrived: boolean
}
const waivedCamper = (overrides: Partial<WaivedRow>): WaivedRow => ({
  id: "w1",
  name: "Wanjiru Kamau",
  age: 16,
  gender: "Female",
  camp: "MYF",
  campus: "Karen",
  percent: 100,
  code: "ABCD2345",
  registeredAt: "2026-11-01T10:00:00+00:00",
  arrived: false,
  ...overrides,
})
const codeRow = (overrides: Record<string, unknown>) => ({
  id: "c1",
  batchId: "b1",
  edition: "December 2026",
  campus: "Karen",
  code: "ABCD2345",
  percent: 100,
  createdAt: "2026-11-01T10:00:00+00:00",
  voided: false,
  usedAt: null,
  usedBy: null,
  ...overrides,
})

let waivedRows: WaivedRow[]
let codeRows: ReturnType<typeof codeRow>[]

// What the database does for each call the screen makes; a call the screen should not make throws, so a wrong name fails the test.
function fakeDatabase(name: string, args: Record<string, unknown>) {
  if (name === "waived_campers") return { data: { ok: true, campers: waivedRows }, error: null }
  if (name === "discount_codes_state") return { data: { ok: true, codes: codeRows }, error: null }
  throw new Error(`Unexpected database call: ${name} ${JSON.stringify(args)}`)
}

const callsTo = (name: string) => fake.rpcOk.mock.calls.filter(([called]) => called === name).map(([, args]) => args)
const showScreen = () =>
  render(
    <TooltipProvider>
      <DiscountsScreen />
    </TooltipProvider>
  )
const rowOf = (text: string) => screen.getByText(text).closest("tr") as HTMLElement
const cardOf = (title: string) => screen.getByText(title, { selector: "[data-slot=card-title]" }).closest("[data-slot=card]") as HTMLElement
// Both tabs stay mounted (one hidden), so rows are always looked for inside the card they belong to.
const codesCard = () => cardOf("Discount codes")
const bodyRowsOf = (card: HTMLElement) => within(card).getAllByRole("row").slice(1)

beforeEach(() => {
  fillBrowserGaps()
  forgetCached("screen", "discounted")
  forgetCached("screen", "codes")
  Object.values(fake.toast).forEach((spy) => spy.mockReset())
  fake.permissions = new Set([manageCodes])
  waivedRows = [
    waivedCamper({
      id: "w1",
      name: "Wanjiru Kamau",
      campus: "Karen",
      percent: 100,
      code: "ABCD2345",
      registeredAt: "2026-11-01T10:00:00+00:00",
      arrived: false,
    }),
    waivedCamper({ id: "w2", name: "Otieno Mark", campus: "Juja", percent: 50, code: "EFGH6789", registeredAt: "2026-11-02T10:00:00+00:00", arrived: true }),
  ]
  codeRows = [
    codeRow({ id: "c1", batchId: "b1", campus: "Karen", code: "ABCD2345" }),
    codeRow({ id: "c2", batchId: "b1", campus: "Karen", code: "EFGH6789", usedAt: "2026-11-02T08:00:00+00:00", usedBy: "Jane Wanjiru", usedCamp: "MYF" }),
    codeRow({ id: "c3", batchId: "b2", campus: "Juja", code: "JKLM2345", percent: 50, createdAt: "2026-11-03T10:00:00+00:00" }),
  ]
  fake.rpcCall.mockReset().mockImplementation(async (name: string, args: Record<string, unknown> = {}) => fakeDatabase(name, args))
  fake.rpcOk.mockReset().mockResolvedValue({ ok: true, codes: ["QQQQ1111", "RRRR2222"] })
  Object.assign(campRecord("MYF"), { runs: true })
  Object.assign(campRecord("MYA"), { runs: false })
  Object.assign(campusesByNetwork, { n1: ["Karen", "Juja"] })
  Object.assign(campusMeta, { Karen: { id: "karen-id", campers: 0 }, Juja: { id: "juja-id", campers: 0 } })
})

afterEach(cleanup)

describe("the campers who used a discount code", () => {
  it("lists them newest first with how much was taken off and whether they have arrived", async () => {
    showScreen()
    await screen.findByText("Wanjiru Kamau")
    const names = bodyRowsOf(cardOf("Discounted campers")).map((row) => within(row).getAllByRole("cell")[0].textContent)
    expect(names).toEqual(["Otieno Mark", "Wanjiru Kamau"])
    expect(within(rowOf("Wanjiru Kamau")).getByText("100% (waived)")).toBeTruthy()
    expect(within(rowOf("Wanjiru Kamau")).getByText("Not arrived")).toBeTruthy()
    expect(within(rowOf("Otieno Mark")).getByText("50% off")).toBeTruthy()
    expect(within(rowOf("Otieno Mark")).getByText("Checked in")).toBeTruthy()
  })

  it("narrows the list by search and clears the filters when nobody matches", async () => {
    showScreen()
    await screen.findByText("Wanjiru Kamau")
    fireEvent.change(screen.getByLabelText(searchLabel), { target: { value: "juja" } })
    expect(screen.queryByText("Wanjiru Kamau")).toBeNull()
    expect(screen.getByText("Otieno Mark")).toBeTruthy()
    fireEvent.change(screen.getByLabelText(searchLabel), { target: { value: "nobody by this name" } })
    expect(await screen.findByText("No discounted campers match these filters.")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }))
    expect(screen.getByText("Wanjiru Kamau")).toBeTruthy()
    expect(screen.getByText("Otieno Mark")).toBeTruthy()
  })

  it("finds a camper with the name's words in any order", async () => {
    showScreen()
    await screen.findByText("Wanjiru Kamau")
    fireEvent.change(screen.getByLabelText(searchLabel), { target: { value: "kamau wanjiru" } })
    expect(screen.getByText("Wanjiru Kamau")).toBeTruthy()
    expect(screen.queryByText("Otieno Mark")).toBeNull()
  })

  it("finds a camper by their code, typed with or without the dash it is shown with", async () => {
    showScreen()
    await screen.findByText("Wanjiru Kamau")
    for (const typed of ["efgh-6789", "EFGH6789", "6789"]) {
      fireEvent.change(screen.getByLabelText(searchLabel), { target: { value: typed } })
      expect(screen.getByText("Otieno Mark")).toBeTruthy()
      expect(screen.queryByText("Wanjiru Kamau")).toBeNull()
    }
  })

  it("filters by arrival", async () => {
    showScreen()
    await screen.findByText("Wanjiru Kamau")
    await chooseFromSelect(screen.getByRole("combobox", { name: "Arrival" }), "Not arrived")
    expect(screen.getByText("Wanjiru Kamau")).toBeTruthy()
    expect(screen.queryByText("Otieno Mark")).toBeNull()
  })

  it("says so when nobody has used a code yet", async () => {
    waivedRows = []
    showScreen()
    expect(await screen.findByText("No campers have used a discount code yet.")).toBeTruthy()
  })

  it("offers another try when the list can't be loaded, and shows it once it can", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    fake.rpcCall.mockImplementation(async (name: string) => (name === "waived_campers" ? { data: { ok: false }, error: null } : fakeDatabase(name, {})))
    showScreen()
    expect(await screen.findByText(/Couldn't load the discounted campers/)).toBeTruthy()
    fake.rpcCall.mockImplementation(async (name: string, args: Record<string, unknown> = {}) => fakeDatabase(name, args))
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(await screen.findByText("Wanjiru Kamau")).toBeTruthy()
  })
})

describe("who may see the codes", () => {
  it("shows the code beside each camper to someone who manages codes", async () => {
    showScreen()
    await screen.findByText("Wanjiru Kamau")
    expect(within(rowOf("Wanjiru Kamau")).getByText("ABCD-2345")).toBeTruthy()
    expect(screen.getByRole("tab", { name: "Discount codes" })).toBeTruthy()
  })

  it("keeps the codes, and the tab that makes them, away from everyone else", async () => {
    fake.permissions = new Set()
    waivedRows = waivedRows.map((entry) => ({ ...entry, code: null }))
    showScreen()
    await screen.findByText("Wanjiru Kamau")
    expect(screen.queryByText("ABCD-2345")).toBeNull()
    expect(screen.queryByRole("columnheader", { name: /Code/ })).toBeNull()
    expect(screen.queryByRole("tab", { name: "Discount codes" })).toBeNull()
    expect(fake.rpcCall.mock.calls.some(([name]) => name === "discount_codes_state")).toBe(false)
  })
})

describe("the codes that have been made", () => {
  const showCodes = async () => {
    showScreen()
    fireEvent.mouseDown(await screen.findByRole("tab", { name: "Discount codes" }), { button: 0 })
    fireEvent.keyDown(screen.getByRole("tab", { name: "Discount codes" }), { key: "Enter" })
    await screen.findByText("Make codes that take a percentage off a camper's or facilitator's fee. 100% waives it.")
    await waitFor(() => expect(screen.queryByText("Loading the codes...")).toBeNull())
  }

  it("shows one row per batch with how many codes it holds and how many are used, newest first", async () => {
    await showCodes()
    const rows = bodyRowsOf(codesCard())
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByText("Juja")).toBeTruthy()
    expect(within(rows[0]).getByText("50% off")).toBeTruthy()
    expect(within(rows[1]).getByText("Karen")).toBeTruthy()
    expect(within(rows[1]).getByText("100% (waived)")).toBeTruthy()
    expect(
      within(rows[1])
        .getAllByRole("cell")
        .map((cell) => cell.textContent)
        .slice(2, 4)
    ).toEqual(["2", "1"])
  })

  it("makes a batch for the chosen campus and shows the new codes to hand out", async () => {
    await showCodes()
    fireEvent.click(screen.getByRole("button", { name: "Create codes" }))
    const dialog = await screen.findByRole("dialog")
    await chooseFromSelect(within(dialog).getByRole("combobox", { name: "Campus" }), "Juja")
    fireEvent.change(within(dialog).getByLabelText("Number of codes"), { target: { value: "2" } })
    fireEvent.change(within(dialog).getByLabelText(/^Discount/), { target: { value: "50" } })
    fireEvent.click(within(dialog).getByRole("button", { name: "Create codes" }))
    await waitFor(() => expect(callsTo("create_discount_codes")).toEqual([{ campus: "juja-id", quantity: 2, percent: 50 }]))
    expect(await screen.findByText("2 codes for Juja")).toBeTruthy()
    expect(screen.getByText("QQQQ-1111")).toBeTruthy()
    expect(screen.getByText("RRRR-2222")).toBeTruthy()
  })

  it("makes facilitator codes without asking for a campus", async () => {
    await showCodes()
    fireEvent.click(screen.getByRole("button", { name: "Create codes" }))
    const dialog = await screen.findByRole("dialog")
    fireEvent.click(within(dialog).getByRole("button", { name: "Facilitators" }))
    expect(within(dialog).queryByRole("combobox", { name: "Campus" })).toBeNull()
    fireEvent.click(within(dialog).getByRole("button", { name: "Create codes" }))
    await waitFor(() => expect(callsTo("create_facilitator_discount_codes")).toEqual([{ quantity: 20, percent: 100 }]))
  })

  it("won't make a batch without a campus, or with a discount above 100%", async () => {
    await showCodes()
    fireEvent.click(screen.getByRole("button", { name: "Create codes" }))
    const dialog = await screen.findByRole("dialog")
    expect((within(dialog).getByRole("button", { name: "Create codes" }) as HTMLButtonElement).disabled).toBe(true)
    await chooseFromSelect(within(dialog).getByRole("combobox", { name: "Campus" }), "Karen")
    expect((within(dialog).getByRole("button", { name: "Create codes" }) as HTMLButtonElement).disabled).toBe(false)
    fireEvent.change(within(dialog).getByLabelText(/^Discount/), { target: { value: "150" } })
    expect(within(dialog).getByText("The discount must be between 1% and 100%.")).toBeTruthy()
    expect((within(dialog).getByRole("button", { name: "Create codes" }) as HTMLButtonElement).disabled).toBe(true)
    expect(callsTo("create_discount_codes")).toEqual([])
  })

  it("shows which camp each person who used a code joined, in front of their name", async () => {
    await showCodes()
    const karenRow = bodyRowsOf(codesCard()).find((row) => within(row).queryByText("Karen"))!
    fireEvent.keyDown(within(karenRow).getByRole("button", { name: "More actions" }), { key: "Enter" })
    fireEvent.click(await screen.findByRole("menuitem", { name: "View codes" }))
    const codes = await screen.findByRole("dialog", { name: "Karen codes" })

    const usedRow = within(codes).getByText("EFGH-6789").closest("tr") as HTMLElement
    expect(within(usedRow).getByLabelText("MYF camp")).toBeTruthy()
    expect(within(usedRow).getByText("Jane Wanjiru")).toBeTruthy()
    const unusedRow = within(codes).getByText("ABCD-2345").closest("tr") as HTMLElement
    expect(within(unusedRow).queryByLabelText(/camp$/)).toBeNull()
  })

  it("voids an unused code only after asking, and never offers it for a used one", async () => {
    await showCodes()
    const karenRow = bodyRowsOf(codesCard()).find((row) => within(row).queryByText("Karen"))!
    fireEvent.keyDown(within(karenRow).getByRole("button", { name: "More actions" }), { key: "Enter" })
    fireEvent.click(await screen.findByRole("menuitem", { name: "View codes" }))
    const codes = await screen.findByRole("dialog", { name: "Karen codes" })
    expect(within(codes).getByText("1 unused, 1 used, 0 voided.", { exact: false })).toBeTruthy()
    expect(within(within(codes).getByText("EFGH-6789").closest("tr") as HTMLElement).queryByRole("button", { name: "More actions" })).toBeNull()
    fireEvent.keyDown(within(within(codes).getByText("ABCD-2345").closest("tr") as HTMLElement).getByRole("button", { name: "More actions" }), { key: "Enter" })
    fireEvent.click(await screen.findByRole("menuitem", { name: "Void code" }))
    expect(await screen.findByText("Void this code?")).toBeTruthy()
    expect(callsTo("void_discount_code")).toEqual([])
    fireEvent.click(screen.getByRole("button", { name: "Void code" }))
    await waitFor(() => expect(callsTo("void_discount_code")).toEqual([{ code_id: "c1" }]))
  })

  describe("batches with every code used", () => {
    beforeEach(() => {
      codeRows = [
        ...codeRows,
        codeRow({
          id: "c4",
          batchId: "b3",
          campus: "Lavington",
          code: "NPQR2345",
          percent: 40,
          createdAt: "2026-11-04T10:00:00+00:00",
          usedAt: "2026-11-05T08:00:00+00:00",
          usedBy: "Mary Achieng",
        }),
      ]
    })

    it("hides them at first and says how many are hidden", async () => {
      await showCodes()
      expect(bodyRowsOf(codesCard())).toHaveLength(2)
      expect(screen.queryByText("Lavington")).toBeNull()
      expect(screen.getByText(/1 used-up batch is hidden/)).toBeTruthy()
    })

    it("shows only them when asked for used-up batches", async () => {
      await showCodes()
      fireEvent.keyDown(screen.getByRole("combobox", { name: "Show batches" }), { key: "Enter" })
      fireEvent.click(await screen.findByRole("option", { name: "Used codes" }))
      const rows = bodyRowsOf(codesCard())
      expect(rows).toHaveLength(1)
      expect(within(rows[0]).getByText("Lavington")).toBeTruthy()
      expect(
        within(rows[0])
          .getAllByRole("cell")
          .map((cell) => cell.textContent)
          .slice(2, 4)
      ).toEqual(["1", "1"])
    })

    it("shows every batch when asked for all of them", async () => {
      await showCodes()
      fireEvent.click(screen.getByRole("button", { name: "Show all batches" }))
      expect(bodyRowsOf(codesCard())).toHaveLength(3)
    })
  })

  it("groups the batches under their campus with the campus's totals", async () => {
    await showCodes()
    fireEvent.keyDown(screen.getByRole("button", { name: "Group codes" }), { key: "Enter" })
    fireEvent.click(await screen.findByRole("menuitemradio", { name: "Group by campus" }))
    expect(await screen.findByText("Karen · 1/2 used")).toBeTruthy()
    expect(screen.getByText("Juja · 0/1 used")).toBeTruthy()
  })
})
