// @vitest-environment jsdom
import * as React from "react"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { chooseFromSelect, fillBrowserGaps } from "./radix-helpers"

// Users and roles, run the way a Super admin uses it: change who can do what, switch people off, remove them, delete roles. This is where a mistake gives
// someone too much access or locks everyone out, so each change must be asked of the database first, and a refusal must change nothing on screen.
// The database is "connected" but stood in for by a fake; nothing here reaches Supabase.
const fake = vi.hoisted(() => ({
  rpcOk: vi.fn(),
  refreshData: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() },
}))

vi.mock("@/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { access_token: "test-token" } } }) } }, liveMode: true }))
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))
vi.mock("@/components/common/leave-guard", () => ({ LeaveGuard: () => null }))
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), fake.toast) }))
vi.mock("@/components/session/session-provider", () => ({ useSession: () => ({ refreshData: fake.refreshData }) }))
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  rpcOk: fake.rpcOk,
  callApi: async (action: () => unknown) => action(),
}))

import { ApiError } from "@/lib/api"
import { UsersAndRolesScreen } from "@/components/users-and-roles/users-and-roles"
import { currentUser } from "@/lib/session"
import { initialRoles, initialUsers, type Role, type User } from "@/lib/staff"

const roles: Role[] = [
  { id: "super-admin", name: "Super admin", description: "Full access.", canSignIn: true, locked: true, permissions: ["register", "check-in"] },
  { id: "registrar", name: "Registrar", description: "Registers walk-ins.", canSignIn: true, permissions: ["register"] },
  { id: "finance", name: "Finance", description: "Checks payments.", canSignIn: true, permissions: [] },
  { id: "kitchen", name: "Kitchen crew", description: "", canSignIn: false, permissions: [] },
]
const users: User[] = [
  { id: "rita", name: "Rita Registrar", email: "rita@mavuno.org", roleId: "registrar", access: "MYA only", status: "active" },
  { id: "alice", name: "Alice Admin", email: "alice@mavuno.org", roleId: "super-admin", access: "Both", status: "active" },
  { id: "bob", name: "Bob Boss", email: "bob@mavuno.org", roleId: "super-admin", access: "Both", status: "active" },
  { id: "kim", name: "", email: "kim@mavuno.org", roleId: "finance", access: "Both", status: "pending" },
]

const callsTo = (name: string) => fake.rpcOk.mock.calls.filter(([called]) => called === name).map(([, args]) => args)
const rowOf = (email: string) => screen.getByText(email).closest("tr") as HTMLElement

function openMoreMenu(row: HTMLElement) {
  fireEvent.pointerDown(within(row).getByRole("button", { name: "More actions" }), { button: 0, ctrlKey: false })
}

async function chooseFromMoreMenu(row: HTMLElement, item: string) {
  openMoreMenu(row)
  fireEvent.click(await screen.findByRole("menuitem", { name: item }))
  return screen.findByRole("dialog")
}

// The tab moves at once; its content follows after the old content has faded out, so wait for the Roles card.
const showRolesTab = async () => {
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Roles" }), { button: 0, ctrlKey: false })
  await screen.findByText("Roles with system access can sign in. The others only tag people, like teams.")
}

beforeEach(() => {
  fillBrowserGaps()
  Object.values(fake.toast).forEach((spy) => spy.mockReset())
  fake.rpcOk.mockReset().mockResolvedValue({ ok: true })
  fake.refreshData.mockReset().mockResolvedValue(undefined)
  initialRoles.splice(0, initialRoles.length, ...roles.map((role) => ({ ...role })))
  initialUsers.splice(0, initialUsers.length, ...users.map((user) => ({ ...user })))
  Object.assign(currentUser, { email: "alice@mavuno.org" })
})

afterEach(cleanup)

describe("the list of users", () => {
  it("lists Super admins first, marks the signed-in person, and shows a pending invite by its email", () => {
    render(<UsersAndRolesScreen />)

    const names = screen
      .getAllByRole("row")
      .slice(1)
      .map((row) => row.textContent ?? "")
    expect(names[0]).toContain("Alice Admin")
    expect(names[1]).toContain("Bob Boss")
    expect(names[0]).toContain("(you)")
    expect(within(rowOf("kim@mavuno.org")).getByText("Invite pending")).toBeTruthy()
  })

  it("orders people by how much their role can do, like the roles list, then by name", () => {
    render(<UsersAndRolesScreen />)

    const rows = screen
      .getAllByRole("row")
      .slice(1)
      .map((row) => row.textContent ?? "")
    const position = (text: string) => rows.findIndex((row) => row.includes(text))
    // Kim comes before Rita by name, but Finance has fewer permissions than Registrar.
    expect(position("Rita Registrar")).toBeLessThan(position("kim@mavuno.org"))
    expect(position("Alice Admin")).toBeLessThan(position("Bob Boss"))
  })
})

describe("changing someone's role and camp access", () => {
  it("asks the database, then shows the new role", async () => {
    render(<UsersAndRolesScreen />)

    await chooseFromSelect(screen.getByLabelText("Role for rita@mavuno.org"), "Finance")

    await waitFor(() => expect(fake.toast.success).toHaveBeenCalledWith("Role successfully updated"))
    expect(callsTo("set_staff_role")).toEqual([{ staff_id: "rita", role: "finance" }])
    expect(within(rowOf("rita@mavuno.org")).getByLabelText("Role for rita@mavuno.org").textContent).toContain("Finance")
  })

  it("keeps the old role and says why when the database refuses", async () => {
    fake.rpcOk.mockRejectedValueOnce(new ApiError("There must always be two Super admins."))
    render(<UsersAndRolesScreen />)

    await chooseFromSelect(screen.getByLabelText("Role for rita@mavuno.org"), "Finance")

    await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("There must always be two Super admins."))
    expect(fake.toast.success).not.toHaveBeenCalled()
    expect(within(rowOf("rita@mavuno.org")).getByLabelText("Role for rita@mavuno.org").textContent).toContain("Registrar")
  })

  it("sends the camp access the way the database spells it", async () => {
    render(<UsersAndRolesScreen />)

    await chooseFromSelect(screen.getByLabelText("Camp access for rita@mavuno.org"), "MYF only")

    await waitFor(() => expect(callsTo("set_staff_access")).toEqual([{ staff_id: "rita", access: "myf" }]))
    expect(fake.toast.success).toHaveBeenCalledWith("Camp access successfully updated")
  })
})

describe("the two Super admins the system must always have", () => {
  it("cannot be switched off or moved to another role", () => {
    render(<UsersAndRolesScreen />)

    expect((screen.getByLabelText("Active: alice@mavuno.org") as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByLabelText("Active: bob@mavuno.org") as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByLabelText("Role for bob@mavuno.org") as HTMLButtonElement).disabled).toBe(true)
  })

  it("cannot be removed: Remove explains why and asks nothing of the database", async () => {
    render(<UsersAndRolesScreen />)

    const dialog = await chooseFromMoreMenu(rowOf("bob@mavuno.org"), "Remove user")

    expect(within(dialog).getByText("Can't remove Bob Boss")).toBeTruthy()
    fireEvent.click(within(dialog).getByRole("button", { name: "Got it" }))
    expect(callsTo("remove_staff")).toEqual([])
  })

  it("cannot remove yourself", async () => {
    render(<UsersAndRolesScreen />)

    const dialog = await chooseFromMoreMenu(rowOf("alice@mavuno.org"), "Remove user")

    expect(within(dialog).getByText("You can't remove yourself")).toBeTruthy()
    expect(callsTo("remove_staff")).toEqual([])
  })
})

describe("switching someone off and on", () => {
  it("asks first, and does nothing when the Super admin backs out", async () => {
    render(<UsersAndRolesScreen />)

    fireEvent.click(screen.getByLabelText("Active: rita@mavuno.org"))
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("Deactivate user?")).toBeTruthy()
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(callsTo("set_staff_status")).toEqual([])
    expect(screen.getByLabelText("Active: rita@mavuno.org").getAttribute("aria-checked")).toBe("true")
  })

  it("deactivates once confirmed, and the person is shown as off", async () => {
    render(<UsersAndRolesScreen />)

    fireEvent.click(screen.getByLabelText("Active: rita@mavuno.org"))
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Deactivate user" }))

    await waitFor(() => expect(fake.toast.success).toHaveBeenCalledWith("User successfully deactivated"))
    expect(callsTo("set_staff_status")).toEqual([{ staff_id: "rita", status: "inactive" }])
    expect(screen.getByLabelText("Active: rita@mavuno.org").getAttribute("aria-checked")).toBe("false")
  })

  it("activates straight away, without a question", async () => {
    initialUsers.splice(0, initialUsers.length, ...users.map((user) => (user.id === "rita" ? { ...user, status: "inactive" as const } : { ...user })))
    render(<UsersAndRolesScreen />)

    fireEvent.click(screen.getByLabelText("Active: rita@mavuno.org"))

    await waitFor(() => expect(fake.toast.success).toHaveBeenCalledWith("User successfully activated"))
    expect(callsTo("set_staff_status")).toEqual([{ staff_id: "rita", status: "active" }])
  })
})

describe("removing a user and cancelling an invite", () => {
  it("removes the person from the list once confirmed", async () => {
    render(<UsersAndRolesScreen />)

    const dialog = await chooseFromMoreMenu(rowOf("rita@mavuno.org"), "Remove user")
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove user" }))

    await waitFor(() => expect(fake.toast.success).toHaveBeenCalledWith("User successfully removed"))
    expect(callsTo("remove_staff")).toEqual([{ staff_id: "rita" }])
    // The row folds away for a moment before it is gone.
    await waitFor(() => expect(screen.queryByText("rita@mavuno.org")).toBeNull())
  })

  it("keeps the person in the list when the database refuses", async () => {
    fake.rpcOk.mockRejectedValueOnce(new ApiError("That person still owns records."))
    render(<UsersAndRolesScreen />)

    const dialog = await chooseFromMoreMenu(rowOf("rita@mavuno.org"), "Remove user")
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove user" }))

    await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("That person still owns records."))
    expect(screen.getByText("rita@mavuno.org")).toBeTruthy()
  })

  it("cancels a pending invite", async () => {
    render(<UsersAndRolesScreen />)

    const dialog = await chooseFromMoreMenu(rowOf("kim@mavuno.org"), "Cancel invite")
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel invite" }))

    await waitFor(() => expect(fake.toast.success).toHaveBeenCalledWith("Invite successfully cancelled"))
    expect(callsTo("remove_staff")).toEqual([{ staff_id: "kim" }])
  })
})

describe("removing someone the database no longer finds", () => {
  it("takes a pending invite off the list when it was already cancelled somewhere else", async () => {
    fake.rpcOk.mockRejectedValueOnce(new ApiError("That user wasn't found.", "not_found"))
    render(<UsersAndRolesScreen />)

    const dialog = await chooseFromMoreMenu(rowOf("kim@mavuno.org"), "Cancel invite")
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel invite" }))

    await waitFor(() => expect(fake.toast.success).toHaveBeenCalledWith("Invite successfully cancelled"))
    await waitFor(() => expect(screen.queryByText("kim@mavuno.org")).toBeNull())
  })

  it("still keeps the person when the refusal is about something else", async () => {
    fake.rpcOk.mockRejectedValueOnce(new ApiError("You can't remove yourself.", "conflict"))
    render(<UsersAndRolesScreen />)

    const dialog = await chooseFromMoreMenu(rowOf("kim@mavuno.org"), "Cancel invite")
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel invite" }))

    await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("You can't remove yourself."))
    expect(screen.getAllByRole("row").some((row) => row.textContent?.includes("kim@mavuno.org"))).toBe(true)
  })
})

describe("resending an invite", () => {
  const resend = (email: string) => {
    openMoreMenu(rowOf(email))
    return screen.findByRole("menuitem", { name: "Resend invite" }).then((item) => fireEvent.click(item))
  }
  const fetchAnswer = (answer: { ok: boolean; message?: string }) => vi.fn().mockResolvedValue({ ok: answer.ok, json: async () => answer })
  afterEach(() => vi.unstubAllGlobals())

  it("sends the same email and role again with no facilitator picked, and says it was resent", async () => {
    const fetchMock = fetchAnswer({ ok: true })
    vi.stubGlobal("fetch", fetchMock)
    render(<UsersAndRolesScreen />)
    await resend("kim@mavuno.org")

    await waitFor(() => expect(fake.toast.success).toHaveBeenCalledWith("Invite successfully resent"))
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body as string)
    expect(sent).toMatchObject({ email: "kim@mavuno.org", roleId: "finance" })
    expect(sent.person).toBeUndefined() // the database uses the facilitator saved on the invite
  })

  it("says what to do when the old invite has no facilitator saved, instead of pointing at a picker that isn't there", async () => {
    vi.stubGlobal("fetch", fetchAnswer({ ok: false, message: "Pick someone who registered as a facilitator." }))
    render(<UsersAndRolesScreen />)
    await resend("kim@mavuno.org")

    await waitFor(() =>
      expect(fake.toast.error).toHaveBeenCalledWith(
        "This invite has no facilitator saved. Cancel it, then invite them again and pick them from the facilitator list."
      )
    )
    expect(fake.toast.success).not.toHaveBeenCalled()
  })
})

describe("deleting a role", () => {
  it("refuses while people still have the role, and points to them", async () => {
    render(<UsersAndRolesScreen />)
    await showRolesTab()

    const dialog = await chooseFromMoreMenu(rowOf("Registrar"), "Delete role")

    expect(within(dialog).getByText("Can't delete Registrar yet")).toBeTruthy()
    expect(callsTo("delete_role")).toEqual([])
  })

  it("never deletes the locked Super admin role", async () => {
    render(<UsersAndRolesScreen />)
    await showRolesTab()

    const dialog = await chooseFromMoreMenu(rowOf("Super admin"), "Delete role")

    expect(within(dialog).getByText("Super admin can't be deleted")).toBeTruthy()
    expect(callsTo("delete_role")).toEqual([])
  })

  it("deletes a role nobody has once confirmed", async () => {
    initialUsers.splice(0, initialUsers.length, ...users.filter((user) => user.roleId !== "finance").map((user) => ({ ...user })))
    render(<UsersAndRolesScreen />)
    await showRolesTab()

    const dialog = await chooseFromMoreMenu(rowOf("Finance"), "Delete role")
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete role" }))

    await waitFor(() => expect(fake.toast.success).toHaveBeenCalledWith("Role successfully deleted"))
    expect(callsTo("delete_role")).toEqual([{ role_id: "finance" }])
    expect(screen.queryByText("Checks payments.")).toBeNull()
  })
})

describe("adding a role", () => {
  it("starts with system sign-in off, so access is never given by accident", async () => {
    render(<UsersAndRolesScreen />)
    await showRolesTab()
    fireEvent.click(screen.getByRole("button", { name: "Add role" }))
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByRole("switch", { name: "Allow system sign-in" }).getAttribute("aria-checked")).toBe("false")
    expect(within(dialog).queryByText("Copy permissions from")).toBeNull()
  })
})
