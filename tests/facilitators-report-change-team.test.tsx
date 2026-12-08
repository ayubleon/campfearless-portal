// @vitest-environment jsdom
import * as React from "react"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { chooseFromSelect, fillBrowserGaps } from "./radix-helpers"

// Changing a facilitator's team and camp from the Facilitators report (migration 0071), run the way a Super admin uses it. The database is a small
// fake here: nothing reaches Supabase.
const fake = vi.hoisted(() => ({
  hydrateFromServer: vi.fn(),
  rpcOk: vi.fn(),
  superAdmin: true,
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
  useSession: () => ({ userId: "u1", can: () => true, canSeeCamp: () => true, isSuperAdmin: fake.superAdmin }),
}))
vi.mock("@/lib/hydrate", () => ({ hydrateFromServer: fake.hydrateFromServer, editionsLoaded: () => true, ensureEditionRecords: async () => false }))
vi.mock("@/lib/use-restricted-camps", () => ({ useRestrictedCamps: () => [] }))
vi.mock("@/lib/api", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/lib/api")>()), rpcOk: fake.rpcOk }))

import { ApiError } from "@/lib/api"
import { ReportsScreen } from "@/components/reports/reports"
import { facilitators, facilitatorTeams } from "@/lib/records"
import { currentEditionIds, editions } from "@/lib/editions"

const onScreenTable = () => within(screen.getAllByRole("table").find((table) => within(table).queryByText("More actions"))!)

const openChangeTeam = async () => {
  render(<ReportsScreen />)
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Facilitators" }), { button: 0 })
  fireEvent.click(screen.getByRole("tab", { name: "Facilitators" }))
  const row = (await screen.findAllByText("Fay Helper"))
    .map((cell) => cell.closest("tr"))
    .find((candidate): candidate is HTMLTableRowElement => candidate !== null && within(candidate).queryByRole("button", { name: "More actions" }) !== null)!
  fireEvent.pointerDown(within(row).getByRole("button", { name: "More actions" }), { button: 0, ctrlKey: false })
  fireEvent.click(await screen.findByRole("menuitem", { name: "Change team" }))
  return screen.findByRole("dialog")
}

beforeEach(() => {
  fillBrowserGaps()
  Object.values(fake.toast).forEach((spy) => spy.mockReset())
  fake.superAdmin = true
  facilitatorTeams.splice(0, facilitatorTeams.length, "Media team", "Worship")
  fake.hydrateFromServer.mockReset().mockResolvedValue(undefined)
  fake.rpcOk.mockReset().mockResolvedValue({ ok: true })
  editions.splice(0, editions.length, { id: "e1", name: "Test edition", open: true, facilitatorFee: 500, restrictUntilCampDay: false })
  currentEditionIds.splice(0, currentEditionIds.length, "e1")
  facilitators.splice(0, facilitators.length, {
    id: "f1",
    editionId: "e1",
    firstName: "Fay",
    lastName: "Helper",
    age: 30,
    gender: "Female",
    phone: "0722000001",
    team: "Media team",
    camp: "MYF",
    campus: "Karen",
    contact: { firstName: "Pam", lastName: "Helper", phone: "0722000002", relationship: "Parent" },
    status: "Registered",
    medical: "",
    feeWaived: false,
    paymentId: null,
  })
})

afterEach(cleanup)

describe("Change team on the Facilitators report", () => {
  it("sends the new team and camp, then reads the records again", async () => {
    const dialog = await openChangeTeam()
    const save = within(dialog).getByRole("button", { name: "Save changes" })
    expect(save.hasAttribute("disabled")).toBe(true) // nothing is different yet
    const [team, serving] = within(dialog).getAllByRole("combobox")
    await chooseFromSelect(team, "Worship")
    await chooseFromSelect(serving, "Both camps")
    fireEvent.click(save)

    await waitFor(() => expect(fake.rpcOk).toHaveBeenCalledWith("change_facilitator_team", { facilitator: "f1", team: "Worship", serving: "Both" }))
    await waitFor(() => expect(fake.hydrateFromServer).toHaveBeenCalled())
    expect(fake.toast.success).toHaveBeenCalledWith("Fay Helper's team successfully changed")
  })

  it("keeps the dialog open and says why when the database refuses", async () => {
    fake.rpcOk.mockRejectedValueOnce(new ApiError("MYA is full."))
    const dialog = await openChangeTeam()
    await chooseFromSelect(within(dialog).getAllByRole("combobox")[1], "MYA")
    fireEvent.click(within(dialog).getByRole("button", { name: "Save changes" }))

    await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("MYA is full."))
    expect(screen.getByRole("dialog")).toBeTruthy()
    expect(fake.hydrateFromServer).not.toHaveBeenCalled()
  })

  it("is not offered to anyone but a Super admin", async () => {
    fake.superAdmin = false
    render(<ReportsScreen />)
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Facilitators" }), { button: 0 })
    fireEvent.click(screen.getByRole("tab", { name: "Facilitators" }))
    await screen.findAllByText("Fay Helper")
    const row = onScreenTable().getByText("Fay Helper").closest("tr") as HTMLElement
    fireEvent.pointerDown(within(row).getByRole("button", { name: "More actions" }), { button: 0, ctrlKey: false })
    await screen.findByRole("menuitem", { name: "Edit details" })
    expect(screen.queryByRole("menuitem", { name: "Change team" })).toBeNull()
  })
})
