// @vitest-environment jsdom
import * as React from "react"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { fillBrowserGaps } from "./radix-helpers"

// The Payments screen, run the way a finance officer uses it: read the M-Pesa amount off the SMS, check it against what is expected, then verify, flag or
// reopen. The database is "connected" but stood in for by a small fake, so nothing here reaches Supabase or writes an audit entry.
const fake = vi.hoisted(() => ({
  rpcCall: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() },
}))

vi.mock("@/lib/supabase", () => ({ supabase: {}, liveMode: true }))
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), fake.toast) }))
vi.mock("@/components/session/session-provider", () => ({ useSession: () => ({ canSeeCamp: () => true }) }))
vi.mock("@/components/common/edition-scope", () => ({ EditionScope: ({ children }: { children: React.ReactNode }) => <>{children}</> }))
vi.mock("@/components/payments/statement-import", () => ({ StatementImportDialog: () => null }))
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  rpcCall: fake.rpcCall,
  callApi: async (action: () => unknown) => action(),
}))

import { PaymentsScreen } from "@/components/payments/payments"
import { forgetCached } from "@/lib/page-cache"
import { campRecord } from "@/lib/camp-data"

type ServerRow = {
  id: string
  code: string
  kind: "Camper" | "Facilitator"
  people: { name: string; age: number }[]
  camp: "MYF" | "MYA"
  campus: string
  expected: number
  amount: number | null
  status: "pending" | "verified" | "flagged"
  registeredBy: string
  createdAt: string
}

const row = (overrides: Partial<ServerRow>): ServerRow => ({
  id: "p1",
  code: "AAAAAAAAA1",
  kind: "Camper",
  people: [{ name: "Jane Wanjiru", age: 16 }],
  camp: "MYF",
  campus: "Alpha",
  expected: 2000,
  amount: null,
  status: "pending",
  registeredBy: "Online",
  createdAt: "2026-11-01T10:00:00+00:00",
  ...overrides,
})

// Three payments: one with no amount yet, one that matches, one that is short.
const noAmount = row({ id: "p1", code: "BBBBBBBBB2", people: [{ name: "Nora Njeri", age: 15 }], createdAt: "2026-11-01T10:00:00+00:00" })
const matching = row({ id: "p2", code: "CCCCCCCCC3", people: [{ name: "Mark Otieno", age: 17 }], amount: 2000, createdAt: "2026-11-01T11:00:00+00:00" })
const short = row({ id: "p3", code: "DDDDDDDDD4", people: [{ name: "Ruth Achieng", age: 16 }], amount: 1500, createdAt: "2026-11-01T12:00:00+00:00" })

let databaseRows: ServerRow[]

// What the database does for each call the screen makes; a call the screen should not make throws, so a wrong name fails the test.
function fakeDatabase(name: string, args: Record<string, unknown>) {
  if (name === "payments_overview") return { data: databaseRows, error: null }
  if (name === "set_payment_amount" || name === "decide_payment") return { data: { ok: true }, error: null }
  throw new Error(`Unexpected database call: ${name} ${JSON.stringify(args)}`)
}

const callsTo = (name: string) => fake.rpcCall.mock.calls.filter(([called]) => called === name).map(([, args]) => args)
const rowOf = (code: string) => screen.getByText(code).closest("tr") as HTMLElement

async function showPayments() {
  render(<PaymentsScreen />)
  await screen.findByText("BBBBBBBBB2")
}

beforeEach(() => {
  fillBrowserGaps()
  forgetCached("screen", "payments")
  Object.values(fake.toast).forEach((spy) => spy.mockReset())
  databaseRows = [noAmount, matching, short]
  fake.rpcCall.mockReset().mockImplementation(async (name: string, args: Record<string, unknown> = {}) => fakeDatabase(name, args))
  Object.assign(campRecord("MYF"), { runs: true })
})

afterEach(cleanup)

describe("reading each payment against what is expected", () => {
  it("asks for the amount when there is none, offers Verify when it matches and Flag when it is short", async () => {
    await showPayments()

    expect(within(rowOf("BBBBBBBBB2")).getByText("Enter amount")).toBeTruthy()
    expect(within(rowOf("BBBBBBBBB2")).getByRole("button", { name: "Flag" })).toBeTruthy()
    expect(within(rowOf("CCCCCCCCC3")).getByRole("button", { name: "Verify" })).toBeTruthy()
    expect(within(rowOf("DDDDDDDDD4")).getByText(/Short/)).toBeTruthy()
    expect(within(rowOf("DDDDDDDDD4")).queryByRole("button", { name: "Verify" })).toBeNull()
  })

  it("offers Verify as soon as the typed amount matches, and saves the amount when the field is left", async () => {
    await showPayments()
    const amount = within(rowOf("BBBBBBBBB2")).getByLabelText("Amount on SMS for BBBBBBBBB2")

    fireEvent.change(amount, { target: { value: "2000" } })
    expect(within(rowOf("BBBBBBBBB2")).getByRole("button", { name: "Verify" })).toBeTruthy()

    fireEvent.blur(amount)
    await waitFor(() => expect(callsTo("set_payment_amount")).toEqual([{ payment: "p1", amount: 2000 }]))
  })

  it("leaves out a payment that was closed at KES 0, because that is a waiver and not a payment", async () => {
    databaseRows = [noAmount, row({ id: "p9", code: "ZZZZZZZZZ9", expected: 0, amount: 0, status: "verified" })]
    await showPayments()

    expect(screen.queryByText("ZZZZZZZZZ9")).toBeNull()
  })
})

describe("verifying a payment", () => {
  it("asks first, then saves the amount and the decision, and shows the payment as verified", async () => {
    await showPayments()

    fireEvent.click(within(rowOf("CCCCCCCCC3")).getByRole("button", { name: "Verify" }))
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText(/Mark Otieno/)).toBeTruthy()
    expect(callsTo("decide_payment")).toEqual([])

    fireEvent.click(within(dialog).getByRole("button", { name: "Verify payment" }))

    await waitFor(() => expect(fake.toast.success).toHaveBeenCalledWith("Payment successfully verified"))
    expect(callsTo("set_payment_amount")).toEqual([{ payment: "p2", amount: 2000 }])
    expect(callsTo("decide_payment")).toEqual([{ payment: "p2", next: "verified" }])
    expect(within(rowOf("CCCCCCCCC3")).getByText("Verified")).toBeTruthy()
    expect(within(rowOf("CCCCCCCCC3")).getByRole("button", { name: "Reopen" })).toBeTruthy()
  })

  it("changes nothing when the officer cancels the question", async () => {
    await showPayments()

    fireEvent.click(within(rowOf("CCCCCCCCC3")).getByRole("button", { name: "Verify" }))
    const dialog = await screen.findByRole("dialog")
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(callsTo("decide_payment")).toEqual([])
    expect(within(rowOf("CCCCCCCCC3")).getByRole("button", { name: "Verify" })).toBeTruthy()
  })

  it("leaves the payment awaiting verification and says why when the database refuses", async () => {
    fake.rpcCall.mockImplementation(async (name: string, args: Record<string, unknown> = {}) =>
      name === "decide_payment" ? { data: { ok: false, message: "The amount no longer matches what is expected." }, error: null } : fakeDatabase(name, args)
    )
    await showPayments()

    fireEvent.click(within(rowOf("CCCCCCCCC3")).getByRole("button", { name: "Verify" }))
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Verify payment" }))

    await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("The amount no longer matches what is expected."))
    expect(fake.toast.success).not.toHaveBeenCalled()
    expect(within(rowOf("CCCCCCCCC3")).getByRole("button", { name: "Verify" })).toBeTruthy()
  })
})

describe("flagging and reopening", () => {
  it("flags a short payment and shows it as flagged", async () => {
    await showPayments()

    fireEvent.click(within(rowOf("DDDDDDDDD4")).getByRole("button", { name: "Flag" }))

    await waitFor(() => expect(fake.toast.success).toHaveBeenCalledWith("Payment successfully flagged"))
    expect(callsTo("decide_payment")).toEqual([{ payment: "p3", next: "flagged" }])
    expect(within(rowOf("DDDDDDDDD4")).getByText("Flagged")).toBeTruthy()
  })

  it("reopens a flagged payment without saving the amount again", async () => {
    databaseRows = [row({ id: "p4", code: "EEEEEEEEE5", amount: 1500, status: "flagged" })]
    render(<PaymentsScreen />)
    await screen.findByText("EEEEEEEEE5")

    fireEvent.click(within(rowOf("EEEEEEEEE5")).getByRole("button", { name: "Reopen" }))

    await waitFor(() => expect(fake.toast.success).toHaveBeenCalledWith("Payment successfully reopened"))
    expect(callsTo("decide_payment")).toEqual([{ payment: "p4", next: "pending" }])
    expect(callsTo("set_payment_amount")).toEqual([])
  })

  it("does not let the amount of a verified payment be changed", async () => {
    databaseRows = [row({ id: "p5", code: "FFFFFFFFF6", amount: 2000, status: "verified" })]
    render(<PaymentsScreen />)
    await screen.findByText("FFFFFFFFF6")

    expect((screen.getByLabelText("Amount on SMS for FFFFFFFFF6") as HTMLInputElement).disabled).toBe(true)
  })
})

describe("when the payments cannot be read", () => {
  it("says so and shows no rows, instead of an empty list that looks like there are no payments", async () => {
    fake.rpcCall.mockImplementation(async () => ({ data: null, error: { message: "Failed to fetch" } }))
    render(<PaymentsScreen />)

    await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("Failed to load payments. Something went wrong on our end. Please try again."))
    expect(screen.queryByText("BBBBBBBBB2")).toBeNull()
  })
})
