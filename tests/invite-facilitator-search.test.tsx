// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { chooseFromSelect, fillBrowserGaps } from "./radix-helpers"
import { makeFacilitator } from "./fixtures"

// Invite user: the role is chosen first, then the facilitator is found by typing into one search box. Only the open edition's
// facilitators can be found.
vi.mock("@/lib/editions", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/editions")>()), currentEditionIds: ["e1"] }))
vi.mock("@/lib/records", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/records")>()),
  facilitators: [
    makeFacilitator({ id: "f1", firstName: "Agnes", lastName: "Wairimu", phone: "0711000001", team: "Kitchen crew" }),
    makeFacilitator({ id: "f2", firstName: "Peter", lastName: "Mwai", phone: "0711000002", team: "Security" }),
    makeFacilitator({ id: "f3", editionId: "old", firstName: "Esther", lastName: "Kamau", phone: "0711000003", team: "Kitchen crew" }),
    makeFacilitator({ id: "f4", firstName: "Ruth", lastName: "Achieng", phone: "0711000004", team: "Registrar" }),
  ],
}))

import { InviteDialog } from "@/components/users-and-roles/users-roles-dialogs"
import type { Role } from "@/lib/staff"

fillBrowserGaps()
afterEach(cleanup)

// Registrar can sign in and is also offered as a facilitator team; Kitchen crew is a team that can't sign in.
const roles: Role[] = [
  { id: "super-admin", name: "Super admin", description: "", canSignIn: true, locked: true, permissions: [] },
  { id: "registrar", name: "Registrar", description: "", canSignIn: true, facilitatorTeam: true, permissions: ["register"] },
  { id: "kitchen-crew", name: "Kitchen crew", description: "", canSignIn: false, permissions: [] },
]
const searchName = "Search facilitator by name, phone or team"
const renderInvite = async (role = "Registrar") => {
  render(<InviteDialog open roles={roles} users={[]} onClose={() => {}} onInvite={() => {}} />)
  await chooseFromSelect(screen.getByRole("combobox", { name: "Role" }), role)
}
const search = (text: string) => fireEvent.change(screen.getByRole("textbox", { name: searchName }), { target: { value: text } })

describe("inviting someone, role first", () => {
  it("asks for the role before showing the facilitator search or the email", () => {
    render(<InviteDialog open roles={roles} users={[]} onClose={() => {}} onInvite={() => {}} />)
    expect(screen.queryByRole("textbox", { name: searchName })).toBeNull()
    expect(screen.queryByPlaceholderText("name@mavuno.org")).toBeNull()
  })

  it("then shows the search, with that team's facilitators first", async () => {
    await renderInvite()
    expect(screen.getByText("They need to have registered as a facilitator first.")).toBeTruthy()
    expect(screen.getByText("1 facilitator is on the Registrar team.")).toBeTruthy()
    search("07110")
    expect(screen.getAllByRole("button", { name: /0711/ })[0].textContent).toContain("Ruth Achieng")
    expect(screen.getByText("0711000004 · Registrar · on this team")).toBeTruthy()
  })

  it("lets a Super admin be invited without a facilitator", async () => {
    await renderInvite("Super admin")
    expect(screen.getByText("Super admins don't have to be facilitators, so you can leave this empty.")).toBeTruthy()
  })

  it("keeps the chosen role when a facilitator from another team is picked", async () => {
    await renderInvite()
    search("Peter")
    fireEvent.click(screen.getByRole("button", { name: /Peter Mwai/ }))
    expect(screen.getByRole("combobox", { name: "Role" }).textContent).toBe("Registrar")
  })
})

describe("finding a facilitator to invite", () => {
  it("shows no list until something is typed", async () => {
    await renderInvite()
    expect(screen.queryByRole("group", { name: "Matching registered facilitators" })).toBeNull()
  })

  it("shows only the open edition's facilitators who match", async () => {
    await renderInvite()
    search("kitchen")
    expect(screen.getByRole("button", { name: /Agnes Wairimu/ })).toBeTruthy()
    expect(screen.queryByRole("button", { name: /Peter Mwai/ })).toBeNull()
    expect(screen.queryByRole("button", { name: /Esther Kamau/ })).toBeNull() // registered for an earlier edition
  })

  it("says so when nobody matches", async () => {
    await renderInvite()
    search("zzz")
    expect(screen.getByText("No one matches that search.")).toBeTruthy()
  })

  it("shows the person once picked, and Clear brings the search back", async () => {
    await renderInvite()
    search("0711000002")
    fireEvent.click(screen.getByRole("button", { name: /Peter Mwai/ }))
    expect(screen.queryByRole("textbox", { name: searchName })).toBeNull()
    expect(screen.getByText("0711000002 · Security")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Clear Peter Mwai" }))
    expect(screen.getByRole("textbox", { name: searchName })).toBeTruthy()
  })

  it("won't invite a facilitator whose team can't sign in, and says why", async () => {
    await renderInvite()
    search("Agnes")
    fireEvent.click(screen.getByRole("button", { name: /Agnes Wairimu/ }))
    expect(screen.getByText("Agnes is on Kitchen crew, which can't sign in to the portal.")).toBeTruthy()
    expect((screen.getByRole("button", { name: "Send invite" }) as HTMLButtonElement).disabled).toBe(true)
  })

  it("keeps the picked person when the rest of the field is tapped", async () => {
    await renderInvite()
    search("Peter")
    fireEvent.click(screen.getByRole("button", { name: /Peter Mwai/ }))
    fireEvent.click(screen.getByText("Facilitator"))
    expect(screen.getByRole("button", { name: "Clear Peter Mwai" })).toBeTruthy()
  })
})
