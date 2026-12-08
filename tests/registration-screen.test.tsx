// @vitest-environment jsdom
import * as React from "react"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { chooseFromSelect, fillBrowserGaps } from "./radix-helpers"

// Walk-in registration, run through the screen the way a registrar uses it. The database is "connected" but stood in for by a small fake: nothing here
// reaches Supabase or writes an audit entry. What matters is what the registrar sees and what is asked of the database.
const fake = vi.hoisted(() => ({
  rpcCall: vi.fn(),
  rpcOk: vi.fn(),
  refreshData: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() },
}))

vi.mock("@/lib/supabase", () => ({ supabase: {}, liveMode: true }))
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), fake.toast) }))
vi.mock("@/components/session/session-provider", () => ({ useSession: () => ({ canSeeCamp: () => true, isSuperAdmin: true, refreshData: fake.refreshData }) }))
vi.mock("@/components/common/edition-scope", () => ({ EditionScope: ({ children }: { children: React.ReactNode }) => <>{children}</> }))
vi.mock("@/components/common/leave-guard", () => ({ LeaveGuard: () => null }))
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  rpcCall: fake.rpcCall,
  rpcOk: fake.rpcOk,
  callApi: async (action: () => unknown) => action(),
}))

import { RegistrationScreen } from "@/components/registration/registration"
import { campRecord } from "@/lib/camp-data"
import { campusesByNetwork, refreshAllCampuses } from "@/lib/campuses"

const registerButton = () => screen.getByRole("button", { name: "Complete & auto check-in" }) as HTMLButtonElement
const typeInto = (label: string | RegExp, value: string, which = 0) => fireEvent.change(screen.getAllByLabelText(label)[which], { target: { value } })

// Fills the whole form for one MYF camper from Mavuno, with a guardian and an M-Pesa code.
async function fillTheForm(overrides: { code?: string } = {}) {
  typeInto("First name", "Jane")
  typeInto("Last name", "Wanjiru")
  const [age, campus, relationship] = screen.getAllByRole("combobox")
  await chooseFromSelect(age, "16")
  fireEvent.click(screen.getByRole("button", { name: "Female" }))
  typeInto("Phone number", "0711000001", 0)
  fireEvent.click(screen.getAllByRole("button", { name: "No" })[0])
  await chooseFromSelect(campus, "Alpha")
  typeInto("Guardian first name", "Mary")
  typeInto("Guardian last name", "Wanjiru")
  typeInto("Phone number", "0722000001", 1)
  await chooseFromSelect(relationship, "Parent")
  fireEvent.change(screen.getByPlaceholderText("e.g UINKH7FJWL"), { target: { value: overrides.code ?? "UINKH7FJWL" } })
}

beforeEach(() => {
  fillBrowserGaps()
  Object.values(fake.toast).forEach((spy) => spy.mockReset())
  fake.rpcCall.mockReset().mockResolvedValue({ data: { ok: true, ids: ["r1"] }, error: null })
  fake.rpcOk.mockReset().mockResolvedValue({ ok: true })
  fake.refreshData.mockReset().mockResolvedValue(undefined)
  campusesByNetwork.Main = ["Alpha"]
  refreshAllCampuses()
  Object.assign(campRecord("MYF"), { runs: true, editionId: "e1", label: "MYF (14 - 18)" })
  campRecord("MYF").details = { ...campRecord("MYF").details, walkInFee: 2000, camperLimit: 1000 }
})

afterEach(cleanup)

describe("the Complete button", () => {
  it("stays off until the camper, the guardian and the M-Pesa code are all filled in", async () => {
    render(<RegistrationScreen />)
    expect(registerButton().disabled).toBe(true)

    await fillTheForm()
    expect(registerButton().disabled).toBe(false)
  })

  it("stays off when the M-Pesa code is not 10 letters and numbers, and says so", async () => {
    render(<RegistrationScreen />)
    await fillTheForm({ code: "SHORT" })

    expect(registerButton().disabled).toBe(true)
    expect(screen.getByText("Please check your M-Pesa code and try again.")).toBeTruthy()
  })

  it("stays off, with the reason, when the camp has no spots left", () => {
    campRecord("MYF").details = { ...campRecord("MYF").details, camperLimit: 0 }
    render(<RegistrationScreen />)

    expect(registerButton().disabled).toBe(true)
    expect(screen.getByText(/MYF is full/)).toBeTruthy()
  })
})

describe("the camp's fee and limit", () => {
  // Camp setup's values arrive from the database after sign-in, replacing the camp's `details`; the screen must show those, not the values it started with.
  it("shows the walk-in fee and the camper limit that Camp setup saved", () => {
    const { details } = campRecord("MYF")
    campRecord("MYF").details = { ...details, walkInFee: 3500, camperLimit: 40 }
    render(<RegistrationScreen />)

    expect(screen.getByText("KES 3,500")).toBeTruthy()
    expect(screen.getByText(/of 40 camper spots used/)).toBeTruthy()
  })

  it("shows the camp's name with the age range Camp setup saved", () => {
    campRecord("MYF").label = "MYF (13 - 16)"
    render(<RegistrationScreen />)

    expect(screen.getByRole("tab", { name: "MYF (13 - 16)" })).toBeTruthy()
  })
})

describe("registering a walk-in", () => {
  it("sends the camper, guardian and code to the database, confirms with a toast and clears the form", async () => {
    render(<RegistrationScreen />)
    await fillTheForm()

    fireEvent.click(registerButton())

    await waitFor(() => expect(fake.toast.success).toHaveBeenCalledWith("Camper successfully registered and checked in", expect.anything()))
    const [name, { input }] = fake.rpcCall.mock.calls[0]
    expect(name).toBe("submit_walk_in_registration")
    expect(input).toMatchObject({
      camp: "MYF",
      code: "UINKH7FJWL",
      confirm: false,
      contact: { firstName: "Mary", lastName: "Wanjiru", phone: "0722000001", relationship: "Parent" },
    })
    expect(input.campers).toHaveLength(1)
    expect(input.campers[0]).toMatchObject({ firstName: "Jane", lastName: "Wanjiru", age: "16", gender: "Female", phone: "0711000001", campus: "Alpha" })
    expect(fake.refreshData).toHaveBeenCalledWith(["camp", "records"])
    await waitFor(() => expect((screen.getAllByLabelText("First name")[0] as HTMLInputElement).value).toBe(""))
  })

  it("cancels the registration when the registrar presses Undo", async () => {
    render(<RegistrationScreen />)
    await fillTheForm()
    fireEvent.click(registerButton())
    await waitFor(() => expect(fake.toast.success).toHaveBeenCalled())

    const { action } = fake.toast.success.mock.calls[0][1]
    action.onClick()

    await waitFor(() => expect(fake.rpcOk).toHaveBeenCalledWith("cancel_registration", { attendee: "r1" }))
    await waitFor(() => expect(fake.toast.success).toHaveBeenCalledWith("Registration successfully cancelled"))
  })

  it("tells the registrar why when the database refuses, and keeps what was typed", async () => {
    fake.rpcCall.mockResolvedValue({ data: { ok: false, reason: "code_used", message: "That M-Pesa code has already been used." }, error: null })
    render(<RegistrationScreen />)
    await fillTheForm()

    fireEvent.click(registerButton())

    await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("That M-Pesa code has already been used."))
    expect(fake.toast.success).not.toHaveBeenCalled()
    expect((screen.getAllByLabelText("First name")[0] as HTMLInputElement).value).toBe("Jane")
  })

  it("shows the standard failure message when the connection drops, and keeps what was typed", async () => {
    fake.rpcCall.mockResolvedValue({ data: null, error: { message: "Failed to fetch" } })
    render(<RegistrationScreen />)
    await fillTheForm()

    fireEvent.click(registerButton())

    await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("Failed to register the campers. Something went wrong on our end. Please try again."))
    expect((screen.getAllByLabelText("First name")[0] as HTMLInputElement).value).toBe("Jane")
  })
})

describe("people who may already be registered", () => {
  it("blocks the registration and names the person when they are already registered", async () => {
    fake.rpcCall.mockResolvedValue({
      data: {
        ok: false,
        reason: "duplicate",
        matches: [{ kind: "same", who: "Jane Wanjiru", role: "MYF camper", reason: "Jane Wanjiru is already registered in this edition." }],
      },
      error: null,
    })
    render(<RegistrationScreen />)
    await fillTheForm()

    fireEvent.click(registerButton())

    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("Already registered")).toBeTruthy()
    expect(within(dialog).getByText(/already registered in this edition/)).toBeTruthy()
    expect(within(dialog).queryByRole("button", { name: "Register anyway" })).toBeNull()
    expect(fake.toast.success).not.toHaveBeenCalled()
  })

  it("registers a similar-looking person only after the registrar confirms, asking the database again with the confirmation", async () => {
    fake.rpcCall
      .mockResolvedValueOnce({
        data: {
          ok: false,
          reason: "warning",
          matches: [{ kind: "similar", who: "Jane Wanjiru", role: "MYF camper", reason: "Same name, a different phone number." }],
        },
        error: null,
      })
      .mockResolvedValueOnce({ data: { ok: true, ids: ["r2"] }, error: null })
    render(<RegistrationScreen />)
    await fillTheForm()

    fireEvent.click(registerButton())
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("Possible duplicate")).toBeTruthy()
    expect(fake.rpcCall).toHaveBeenCalledTimes(1)

    fireEvent.click(within(dialog).getByRole("button", { name: "Register anyway" }))

    await waitFor(() => expect(fake.toast.success).toHaveBeenCalled())
    expect(fake.rpcCall).toHaveBeenCalledTimes(2)
    expect(fake.rpcCall.mock.calls[1][1].input.confirm).toBe(true)
  })
})
