// @vitest-environment jsdom
import * as React from "react"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { fillBrowserGaps } from "./radix-helpers"

// The Edit camper details window, opened and closed the way a screen does it: the screen holds the camper being edited and clears it to close.
// Every way of closing must work (the X, Cancel, Escape, and Save), and opening it for another camper must show that camper's details.
vi.mock("@/components/session/session-provider", () => ({ useSession: () => ({ can: () => true, isSuperAdmin: false }) }))

import { EditCamperDialog, type EditDraft } from "@/components/people/edit-camper-dialog"

const draftFor = (id: string, firstName: string): EditDraft => ({
  id,
  firstName,
  lastName: "Test",
  age: "15",
  gender: "Male",
  phone: "0712345678",
  baptized: "No",
  medical: false,
  medicalDetails: "",
  contact: { firstName: "Pam", lastName: "Kamau", phone: "0722000111", relationship: "Parent" },
  team: "",
  serving: "",
})
const saved = vi.fn()

function Screen() {
  const [editing, setEditing] = React.useState<EditDraft | null>(null)
  return (
    <>
      <button type="button" onClick={() => setEditing(draftFor("1", "Amani"))}>
        Edit Amani
      </button>
      <button type="button" onClick={() => setEditing(draftFor("2", "Zawadi"))}>
        Edit Zawadi
      </button>
      <EditCamperDialog draft={editing} subject={editing ? { role: "Camper", camp: "MYF" } : null} onClose={() => setEditing(null)} onSaved={saved} />
    </>
  )
}

const windowTitle = () => screen.queryByText("Edit camper details")
const openFor = (name: string) => fireEvent.click(screen.getByRole("button", { name: `Edit ${name}` }))
const expectClosed = () => waitFor(() => expect(windowTitle()).toBeNull())

beforeEach(() => {
  fillBrowserGaps()
  saved.mockReset()
  render(<Screen />)
})
afterEach(cleanup)

describe("the Edit camper details window", () => {
  it("closes with the X", async () => {
    openFor("Amani")
    expect(windowTitle()).not.toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Close edit camper details" }))
    await expectClosed()
  })

  it("closes with Cancel", async () => {
    openFor("Amani")
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    await expectClosed()
  })

  it("closes with Escape", async () => {
    openFor("Amani")
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" })
    await expectClosed()
  })

  it("closes after saving, and tells the screen what was saved", async () => {
    openFor("Amani")
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }))
    await expectClosed()
    expect(saved).toHaveBeenCalledWith(expect.objectContaining({ id: "1", firstName: "Amani" }))
  })

  it("shows the next camper's details when opened again, not the previous camper's", async () => {
    openFor("Amani")
    fireEvent.click(screen.getByRole("button", { name: "Close edit camper details" }))
    await expectClosed()
    openFor("Zawadi")
    expect((screen.getByDisplayValue("Zawadi") as HTMLInputElement).value).toBe("Zawadi")
    expect(screen.queryByDisplayValue("Amani")).toBeNull()
  })
})
