// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { chooseFromSelect, fillBrowserGaps } from "./radix-helpers"

// Edit details for a camper or a facilitator, connected to the database: what is sent when the emergency contact or a facilitator's camps are
// changed, and what is left alone. The database is the fake below, which records every call.
const fake = vi.hoisted(() => ({ rpcOk: vi.fn(), superAdmin: true }))

vi.mock("@/lib/supabase", () => ({ supabase: {}, liveMode: true }))
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }) }))
vi.mock("@/lib/api", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/api")>()), rpcOk: fake.rpcOk }))
vi.mock("@/components/session/session-provider", () => ({ useSession: () => ({ can: () => true, isSuperAdmin: fake.superAdmin }) }))

import { EditCamperDialog, type EditDraft } from "@/components/people/edit-camper-dialog"

const camperDraft: EditDraft = {
  id: "c1",
  firstName: "Mary",
  lastName: "Wanjiru",
  age: "15",
  gender: "Female",
  phone: "0711000111",
  baptized: "No",
  medical: false,
  medicalDetails: "",
  contact: { firstName: "Pam", lastName: "Kamau", phone: "0722000111", relationship: "Parent" },
  team: "",
  serving: "",
}
const facilitatorDraft: EditDraft = {
  ...camperDraft,
  id: "f1",
  firstName: "Sam",
  lastName: "Otieno",
  age: "30",
  gender: "Male",
  team: "Ushers",
  serving: "MYF",
}

const open = (draft: EditDraft, role: "Camper" | "Facilitator") =>
  render(<EditCamperDialog draft={draft} subject={{ role, camp: role === "Camper" ? "MYF" : "" }} onClose={vi.fn()} onSaved={vi.fn()} />)
const save = () => fireEvent.click(screen.getByRole("button", { name: "Save changes" }))
const callsTo = (name: string) => fake.rpcOk.mock.calls.filter(([called]) => called === name)

beforeEach(() => {
  fillBrowserGaps()
  fake.rpcOk.mockReset().mockResolvedValue({ ok: true })
  fake.superAdmin = true
})
afterEach(cleanup)

describe("the emergency contact in Edit details", () => {
  it("shows the saved contact", () => {
    open(camperDraft, "Camper")

    expect(screen.getByDisplayValue("Pam")).toBeTruthy()
    expect(screen.getByDisplayValue("Kamau")).toBeTruthy()
    expect(screen.getByDisplayValue("0722000111")).toBeTruthy()
    expect(screen.getByRole("combobox", { name: "Relationship" }).textContent).toContain("Parent")
  })

  it("saves a corrected contact for a camper and a facilitator alike", async () => {
    open(facilitatorDraft, "Facilitator")

    fireEvent.change(screen.getByDisplayValue("Kamau"), { target: { value: "Mwangi" } })
    fireEvent.change(screen.getByDisplayValue("0722000111"), { target: { value: "+254 744 555 666" } })
    await chooseFromSelect(screen.getByRole("combobox", { name: "Relationship" }), "Campus lead")
    save()

    await waitFor(() => expect(callsTo("edit_attendee_contact")).toHaveLength(1))
    expect(callsTo("edit_attendee_contact")[0][1]).toEqual({
      attendee: "f1",
      first: "Pam",
      last: "Mwangi",
      phone: "+254 744 555 666",
      relationship: "Campus lead",
    })
  })

  it("refuses a changed contact whose name has numbers, and says so", () => {
    open(camperDraft, "Camper")

    fireEvent.change(screen.getByDisplayValue("Pam"), { target: { value: "P4m" } })

    expect(screen.getByText("Use letters only.")).toBeTruthy()
    expect((screen.getByRole("button", { name: "Save changes" }) as HTMLButtonElement).disabled).toBe(true)
  })

  it("lets the other details be edited when an older contact would not pass today's rules, and leaves that contact alone", async () => {
    open({ ...camperDraft, contact: { ...camperDraft.contact, firstName: "Pam2" } }, "Camper")

    fireEvent.change(screen.getByDisplayValue("15"), { target: { value: "16" } })
    save()

    await waitFor(() => expect(callsTo("edit_attendee")).toHaveLength(1))
    expect(callsTo("edit_attendee_contact")).toHaveLength(0)
  })
})

describe("the camps a facilitator serves in Edit details", () => {
  it("lets a Super admin move them to both camps", async () => {
    open(facilitatorDraft, "Facilitator")

    await chooseFromSelect(screen.getByRole("combobox", { name: "Camps served" }), "Both camps")
    save()

    await waitFor(() => expect(callsTo("change_facilitator_team")).toHaveLength(1))
    expect(callsTo("change_facilitator_team")[0][1]).toEqual({ facilitator: "f1", team: "Ushers", serving: "Both" })
  })

  it("shows the camps to anyone else but does not let them change it", () => {
    fake.superAdmin = false
    open(facilitatorDraft, "Facilitator")

    const camps = screen.getByRole("combobox", { name: "Camps served" })
    expect(camps.textContent).toContain("MYF")
    expect((camps as HTMLButtonElement).disabled).toBe(true)
  })

  it("is not offered for a camper", () => {
    open(camperDraft, "Camper")

    expect(screen.queryByRole("combobox", { name: "Camps served" })).toBeNull()
  })

  it("does not ask the database to change the camps when they were left as they are", async () => {
    open(facilitatorDraft, "Facilitator")

    fireEvent.change(screen.getByDisplayValue("30"), { target: { value: "31" } })
    save()

    await waitFor(() => expect(callsTo("edit_attendee")).toHaveLength(1))
    expect(callsTo("change_facilitator_team")).toHaveLength(0)
  })
})

describe("a facilitator's age in Edit details", () => {
  const movedCamperDraft: EditDraft = { ...facilitatorDraft, age: "15" }
  const saveButton = () => screen.getByRole("button", { name: "Save changes" })

  it("lets someone moved over from MYF as a camper under 18 keep the age on record", () => {
    open(movedCamperDraft, "Facilitator")
    fireEvent.change(screen.getByDisplayValue("Otieno"), { target: { value: "Odhiambo" } })

    expect(screen.queryByText("Facilitators are 18 or older.")).toBeNull()
    expect(saveButton().hasAttribute("disabled")).toBe(false)
  })

  it("refuses to change that age to another under 18", () => {
    open(movedCamperDraft, "Facilitator")

    fireEvent.change(screen.getByDisplayValue("15"), { target: { value: "16" } })

    expect(screen.getByText("Facilitators are 18 or older.")).toBeTruthy()
    expect(saveButton().hasAttribute("disabled")).toBe(true)
  })

  it("still refuses an age under 18 for a facilitator who is on record as an adult", () => {
    open(facilitatorDraft, "Facilitator")

    fireEvent.change(screen.getByDisplayValue("30"), { target: { value: "17" } })

    expect(screen.getByText("Facilitators are 18 or older.")).toBeTruthy()
  })
})
