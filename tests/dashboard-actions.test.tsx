// @vitest-environment jsdom
import * as React from "react"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { makeCamper } from "./fixtures"

// The dashboard's check-in, undo, exit permit and cancel actions, run through the screen the way staff use them. The dashboard is started with the
// database "connected" but everything behind it is a small in-memory fake: nothing here reaches Supabase, writes an audit entry or needs cleaning up.
const fake = vi.hoisted(() => ({
  rpcOk: vi.fn(),
  loadRoster: vi.fn(),
  loadRosterVersion: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() },
  superAdmin: false,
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
vi.mock("@/components/session/session-provider", () => ({ useSession: () => ({ can: () => true, canSeeCamp: () => true, isSuperAdmin: fake.superAdmin }) }))
vi.mock("@/components/common/edition-scope", () => ({ EditionScope: ({ children }: { children: React.ReactNode }) => <>{children}</> }))
vi.mock("@/components/dashboard/milestone-celebration", () => ({ MilestoneCelebration: () => null }))
// The charts measure their own size, which a test browser can't; these tests are about the roster's actions, not the charts.
vi.mock("@/components/dashboard/dashboard-charts", () => ({ AttendanceDonutCard: () => null, GenderDonutCard: () => null }))
vi.mock("@/lib/roster-live", () => ({ loadRoster: fake.loadRoster, loadRosterVersion: fake.loadRosterVersion }))
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  rpcOk: fake.rpcOk,
  callApi: async (action: () => unknown) => action(),
}))

import { ApiError } from "@/lib/api"
import { DashboardOverview } from "@/components/dashboard/dashboard-overview"
import { TooltipProvider } from "@/ui/tooltip"
import { allCampuses } from "@/lib/campuses"
import { setCampClosed } from "@/lib/camp-data"
import { facilitatorTeams } from "@/lib/records"
import { chooseFromSelect, fillBrowserGaps } from "./radix-helpers"

type Status = "Registered" | "Checked in" | "Checked out"
const allStatuses: Status[] = ["Registered", "Checked in", "Checked out"]

const people = {
  aaron: makeCamper({ id: "c1", firstName: "Aaron", lastName: "Registered", phone: "0711000001" }),
  beth: makeCamper({ id: "c2", firstName: "Beth", lastName: "Present", phone: "0711000002", status: "Checked in" }),
  caleb: makeCamper({ id: "c3", firstName: "Caleb", lastName: "Departed", phone: "0711000003", status: "Checked out", exitAt: "2026-11-15T10:00:00Z" }),
  dina: makeCamper({ id: "c4", firstName: "Dina", lastName: "Adult", phone: "0799000004", camp: "MYA", age: 21, campus: "Karen" }),
}

// A facilitator is on the roster too, with the team and camp the change-team tests work on.
const facilitatorFay = {
  id: "f1",
  editionId: "e1",
  firstName: "Fay",
  lastName: "Helper",
  age: 30,
  gender: "Female" as const,
  phone: "0722000001",
  team: "Media team",
  camp: "MYF" as const,
  campus: "Karen",
  contact: { firstName: "Pam", lastName: "Helper", phone: "0722000002", relationship: "Parent" },
  status: "Registered" as const,
  medical: "",
  feeWaived: false,
  paymentId: null,
}
let statusById: Record<string, Status>
let cancelledIds: Set<string>
let phoneTakenById: Set<string>
let facilitatorChoice: { team: string; camp: "MYF" | "MYA" | "Both" }

// What the database would do for each call the dashboard makes. Calls the dashboard shouldn't make here throw, so a wrong name or shape fails the test.
function applyToFakeDatabase(name: string, args: Record<string, unknown>) {
  const ids = (args.ids as string[] | undefined) ?? [(args.attendee ?? args.reg ?? args.camper) as string]
  for (const id of ids) {
    if (name === "check_in" || name === "undo_check_out") statusById[id] = "Checked in"
    else if (name === "undo_check_in") statusById[id] = "Registered"
    else if (name === "exit_permit") statusById[id] = "Checked out"
    else if (name === "set_phone_taken") {
      if (args.taken) phoneTakenById.add(id)
      else phoneTakenById.delete(id)
    } else if (name === "cancel_registration") cancelledIds.add(id)
    else if (name === "move_camper_to_facilitator") cancelledIds.add(args.camper as string)
    else if (name === "change_facilitator_team") facilitatorChoice = { team: args.team as string, camp: args.serving as "MYF" | "MYA" | "Both" }
    else throw new Error(`Unexpected database call: ${name}`)
  }
}

beforeEach(() => {
  statusById = { c1: "Registered", c2: "Checked in", c3: "Checked out", c4: "Registered" }
  cancelledIds = new Set()
  phoneTakenById = new Set()
  facilitatorChoice = { team: facilitatorFay.team, camp: facilitatorFay.camp }
  Object.values(fake.toast).forEach((spy) => spy.mockReset())
  fake.rpcOk.mockReset().mockImplementation(async (name: string, args: Record<string, unknown>) => {
    applyToFakeDatabase(name, args)
    return { ok: true }
  })
  fake.loadRosterVersion.mockReset().mockResolvedValue(null)
  fake.loadRoster.mockReset().mockImplementation(async () => ({
    editionId: "e1",
    editionName: "Test edition",
    campers: Object.values(people)
      .filter((camper) => !cancelledIds.has(camper.id))
      .map((camper) => ({ ...camper, status: statusById[camper.id], phoneTaken: phoneTakenById.has(camper.id) })),
    facilitators: [{ ...facilitatorFay, ...facilitatorChoice }],
  }))
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})

afterEach(cleanup)

async function showDashboard() {
  render(
    <TooltipProvider>
      <DashboardOverview />
    </TooltipProvider>
  )
  await screen.findByText("Aaron Registered")
}

// The roster row (the Check-in/out popup can show the same name while it is open).
const rowOf = (name: string) =>
  screen
    .getAllByText(name)
    .map((cell) => cell.closest("tr"))
    .find(Boolean) as HTMLElement
const statusOf = (name: string) => allStatuses.find((status) => within(rowOf(name)).queryByText(status))

function openRowMenu(name: string) {
  fireEvent.pointerDown(within(rowOf(name)).getByRole("button", { name: "More actions" }), { button: 0, ctrlKey: false })
}

async function chooseFromRowMenu(name: string, item: string) {
  openRowMenu(name)
  fireEvent.click(await screen.findByRole("menuitem", { name: item }))
  return screen.findByRole("dialog")
}

// For menu items that act straight away, with no confirmation dialog to wait for.
async function clickRowMenuItem(name: string, item: string) {
  openRowMenu(name)
  fireEvent.click(await screen.findByRole("menuitem", { name: item }))
}

// Checking in an MYF camper asks "Does the camper have a phone?" first; one tap on Yes or No answers it and checks them in.
// Yes turns the question into the list of what was handed in; Check in there sends it (empty here unless a list is given).
const answerPhoneQuestion = async (answer: "Yes" | "No", items?: string) => {
  fireEvent.click(await screen.findByRole("button", { name: answer }))
  if (answer === "No") return
  const dialog = await screen.findByRole("dialog")
  if (items !== undefined) fireEvent.change(within(dialog).getByLabelText("Items handed in"), { target: { value: items } })
  fireEvent.click(within(dialog).getByRole("button", { name: "Check in" }))
}

describe("checking in from a roster row", () => {
  it("asks the database to check the camper in and shows them as checked in", async () => {
    await showDashboard()
    expect(statusOf("Aaron Registered")).toBe("Registered")

    fireEvent.click(within(rowOf("Aaron Registered")).getByRole("button", { name: "Check in" }))
    await answerPhoneQuestion("No")

    await waitFor(() => expect(statusOf("Aaron Registered")).toBe("Checked in"))
    expect(fake.rpcOk).toHaveBeenCalledWith("check_in", { ids: ["c1"], phone_ids: [], phone_items: {} })
    expect(fake.toast.success).toHaveBeenCalledWith("Aaron Registered successfully checked in", expect.anything())
  })

  it("leaves the camper as registered and says why when the database refuses", async () => {
    fake.rpcOk.mockRejectedValueOnce(new ApiError("Already checked in."))
    await showDashboard()

    fireEvent.click(within(rowOf("Aaron Registered")).getByRole("button", { name: "Check in" }))
    await answerPhoneQuestion("No")

    await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("Already checked in."))
    expect(statusOf("Aaron Registered")).toBe("Registered")
  })
})

describe("the Check-in/out camper popup", () => {
  const findCamper = async (search: string) => {
    fireEvent.click(screen.getByRole("button", { name: "Find camper" }))
    const dialog = await screen.findByRole("dialog")
    fireEvent.change(within(dialog).getByLabelText("Find someone by name, phone or M-Pesa code"), { target: { value: search } })
    return dialog
  }
  const matchRow = (dialog: HTMLElement, name: string) => within(dialog).getByText(name).closest(".rounded-2xl") as HTMLElement

  it("offers Check in to someone registered, Check out to someone on site, and nothing to someone who has left", async () => {
    await showDashboard()
    const dialog = await findCamper("0711")
    expect(within(matchRow(dialog, "Aaron Registered")).queryByRole("button", { name: "Check in" })).not.toBeNull()
    expect(within(matchRow(dialog, "Beth Present")).queryByRole("button", { name: "Check out" })).not.toBeNull()
    expect(within(matchRow(dialog, "Caleb Departed")).queryByRole("button")).toBeNull()
  })

  it("finds a name typed with a slip, and says these are close matches", async () => {
    await showDashboard()
    const dialog = await findCamper("Aron Registred")
    expect(within(dialog).getByText("No exact match. 1 close match, closest first.")).toBeTruthy()
    expect(within(matchRow(dialog, "Aaron Registered")).queryByRole("button", { name: "Check in" })).not.toBeNull()
  })

  it("never guesses at a number", async () => {
    await showDashboard()
    const dialog = await findCamper("0712000001")
    expect(within(dialog).getByText("No one matches this search.")).toBeTruthy()
  })

  it("checks someone in from their row, and keeps the popup open for the next person", async () => {
    await showDashboard()
    const dialog = await findCamper("0711")
    fireEvent.click(within(matchRow(dialog, "Aaron Registered")).getByRole("button", { name: "Check in" }))
    await answerPhoneQuestion("No")

    await waitFor(() => expect(statusOf("Aaron Registered")).toBe("Checked in"))
    expect(fake.rpcOk).toHaveBeenCalledWith("check_in", { ids: ["c1"], phone_ids: [], phone_items: {} })
    expect(screen.getByLabelText("Find someone by name, phone or M-Pesa code")).toBeTruthy()
  })

  it("checks someone out from their row once staff confirm", async () => {
    await showDashboard()
    const dialog = await findCamper("0711")
    fireEvent.click(within(matchRow(dialog, "Beth Present")).getByRole("button", { name: "Check out" }))
    // The confirmation opens on top of the popup.
    const confirm = await waitFor(() => screen.getByRole("dialog", { name: /check out/i }))
    fireEvent.click(within(confirm).getByRole("button", { name: "Check out" }))

    await waitFor(() => expect(statusOf("Beth Present")).toBe("Checked out"))
    expect(fake.rpcOk).toHaveBeenCalledWith("exit_permit", { attendee: "c2" })
  })

  it("shows nothing until something is typed, and each match's camp", async () => {
    await showDashboard()
    const dialog = await findCamper("")
    expect(within(dialog).queryByText(/found/)).toBeNull()
    fireEvent.change(within(dialog).getByLabelText("Find someone by name, phone or M-Pesa code"), { target: { value: "Dina Adult" } })
    expect(within(dialog).getByLabelText("MYA camp").parentElement?.textContent).toBe("MYADina Adult")
  })
})

describe("the phone question when checking in an MYF camper", () => {
  beforeEach(fillBrowserGaps) // the Phone filter is a select

  it("asks before anything is sent, and Yes checks them in with the phone recorded and tags the row", async () => {
    await showDashboard()

    fireEvent.click(within(rowOf("Aaron Registered")).getByRole("button", { name: "Check in" }))

    expect(await screen.findByText("Does the camper have a phone?")).toBeTruthy()
    expect(fake.rpcOk).not.toHaveBeenCalled()
    await answerPhoneQuestion("Yes")
    await waitFor(() => expect(statusOf("Aaron Registered")).toBe("Checked in"))
    expect(fake.rpcOk).toHaveBeenCalledWith("check_in", { ids: ["c1"], phone_ids: ["c1"], phone_items: { c1: "" } })
    expect(within(rowOf("Aaron Registered")).getByText("Phone")).toBeTruthy()
  })

  it("sends the list typed after Yes, shows it on the Phone tag, and Back returns to the question", async () => {
    await showDashboard()

    fireEvent.click(within(rowOf("Aaron Registered")).getByRole("button", { name: "Check in" }))
    fireEvent.click(await screen.findByRole("button", { name: "Yes" }))
    expect(await screen.findByText("What did they hand in?")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Back" }))
    expect(await screen.findByText("Does the camper have a phone?")).toBeTruthy()
    expect(fake.rpcOk).not.toHaveBeenCalled()

    await answerPhoneQuestion("Yes", "Iphone 12 pro\n\n White cable ")
    await waitFor(() => expect(statusOf("Aaron Registered")).toBe("Checked in"))
    expect(fake.rpcOk).toHaveBeenCalledWith("check_in", { ids: ["c1"], phone_ids: ["c1"], phone_items: { c1: "Iphone 12 pro\n\n White cable " } })
    fireEvent.click(within(rowOf("Aaron Registered")).getByRole("button", { name: "What Aaron Registered handed in" }))
    expect(await screen.findByText("White cable")).toBeTruthy()
  })

  it("checks them in with no phone recorded when the answer is No", async () => {
    await showDashboard()

    fireEvent.click(within(rowOf("Aaron Registered")).getByRole("button", { name: "Check in" }))
    await answerPhoneQuestion("No")

    await waitFor(() => expect(statusOf("Aaron Registered")).toBe("Checked in"))
    expect(within(rowOf("Aaron Registered")).queryByText("Phone")).toBeNull()
  })

  it("does nothing when staff cancel the question", async () => {
    await showDashboard()

    fireEvent.click(within(rowOf("Aaron Registered")).getByRole("button", { name: "Check in" }))
    fireEvent.click(await screen.findByRole("button", { name: "Close phone question" }))

    await waitFor(() => expect(screen.queryByText("Does the camper have a phone?")).toBeNull())
    expect(fake.rpcOk).not.toHaveBeenCalled()
    expect(statusOf("Aaron Registered")).toBe("Registered")
  })

  it("is not asked for an MYA camper, who checks in straight away", async () => {
    await showDashboard()

    fireEvent.click(within(rowOf("Dina Adult")).getByRole("button", { name: "Check in" }))

    await waitFor(() => expect(statusOf("Dina Adult")).toBe("Checked in"))
    expect(screen.queryByText("Does the camper have a phone?")).toBeNull()
    expect(fake.rpcOk).toHaveBeenCalledWith("check_in", { ids: ["c4"], phone_ids: [], phone_items: {} })
  })

  it("lists only the campers who handed a phone in when the Phone filter is chosen", async () => {
    await showDashboard()
    fireEvent.click(within(rowOf("Aaron Registered")).getByRole("button", { name: "Check in" }))
    await answerPhoneQuestion("Yes")
    await waitFor(() => expect(statusOf("Aaron Registered")).toBe("Checked in"))

    await chooseFromSelect(screen.getByRole("combobox", { name: "Phone" }), "Phone (1)")

    const shownNames = () => screen.queryAllByRole("row").map((row) => row.textContent ?? "")
    await waitFor(() => {
      expect(shownNames().some((text) => text.includes("Aaron Registered"))).toBe(true)
      expect(shownNames().some((text) => text.includes("Beth Present"))).toBe(false)
    })
  })

  it("forgets the phone when the check-in is undone", async () => {
    await showDashboard()
    fireEvent.click(within(rowOf("Aaron Registered")).getByRole("button", { name: "Check in" }))
    await answerPhoneQuestion("Yes")
    await waitFor(() => expect(statusOf("Aaron Registered")).toBe("Checked in"))

    const dialog = await chooseFromRowMenu("Aaron Registered", "Undo check in")
    fireEvent.click(within(dialog).getByRole("button", { name: "Undo check in" }))

    await waitFor(() => expect(statusOf("Aaron Registered")).toBe("Registered"))
    expect(within(rowOf("Aaron Registered")).queryByText("Phone")).toBeNull()
  })
})

describe("recording a phone after the camper has checked in", () => {
  it("offers Phone taken, tags the row, then offers No phone to clear it", async () => {
    await showDashboard()

    await clickRowMenuItem("Beth Present", "Phone taken")

    await waitFor(() => expect(within(rowOf("Beth Present")).getByText("Phone")).toBeTruthy())
    expect(fake.rpcOk).toHaveBeenCalledWith("set_phone_taken", { reg: "c2", taken: true })

    await clickRowMenuItem("Beth Present", "No phone")

    await waitFor(() => expect(within(rowOf("Beth Present")).queryByText("Phone")).toBeNull())
    expect(fake.rpcOk).toHaveBeenCalledWith("set_phone_taken", { reg: "c2", taken: false })
  })

  it("is not offered for an MYA camper", async () => {
    await showDashboard()
    fireEvent.click(within(rowOf("Dina Adult")).getByRole("button", { name: "Check in" }))
    await waitFor(() => expect(statusOf("Dina Adult")).toBe("Checked in"))

    openRowMenu("Dina Adult")
    await screen.findByRole("menuitem", { name: "Undo check in" })

    expect(screen.queryByRole("menuitem", { name: "Phone taken" })).toBeNull()
  })
})

describe("a camp that has closed", () => {
  afterEach(() => {
    setCampClosed("MYF", false)
    fake.superAdmin = false
  })

  it("shows a camper who never checked in as a No-show, and offers staff no check-in", async () => {
    setCampClosed("MYF", true)
    await showDashboard()

    expect(within(rowOf("Aaron Registered")).getByText("No-show")).toBeTruthy()
    expect(within(rowOf("Aaron Registered")).queryByRole("button", { name: "Check in" })).toBeNull()
    expect(within(rowOf("Dina Adult")).getByRole("button", { name: "Check in" })).toBeTruthy() // MYA is still running
  })

  it("still lets a Super admin check someone in", async () => {
    fake.superAdmin = true
    setCampClosed("MYF", true)
    await showDashboard()

    expect(within(rowOf("Aaron Registered")).getByRole("button", { name: "Check in" })).toBeTruthy()
  })

  it("takes the undo and phone items out of a checked-in camper's menu for staff", async () => {
    setCampClosed("MYF", true)
    await showDashboard()

    openRowMenu("Beth Present")
    await screen.findByRole("menuitem", { name: "Emergency contact" })

    expect(screen.queryByRole("menuitem", { name: "Phone taken" })).toBeNull()
    expect(screen.queryByRole("menuitem", { name: "Undo check in" })).toBeNull()
  })
})

describe("checking someone out", () => {
  it("checks the camper out once staff confirm", async () => {
    await showDashboard()

    fireEvent.click(within(rowOf("Beth Present")).getByRole("button", { name: "Check out" }))
    const dialog = await screen.findByRole("dialog")
    fireEvent.click(within(dialog).getByRole("button", { name: "Check out" }))

    await waitFor(() => expect(statusOf("Beth Present")).toBe("Checked out"))
    expect(fake.rpcOk).toHaveBeenCalledWith("exit_permit", { attendee: "c2" })
    expect(fake.toast.success).toHaveBeenCalledWith("Successfully checked out")
  })

  it("does nothing when staff back out of the confirmation", async () => {
    await showDashboard()

    fireEvent.click(within(rowOf("Beth Present")).getByRole("button", { name: "Check out" }))
    const dialog = await screen.findByRole("dialog")
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(fake.rpcOk).not.toHaveBeenCalled()
    expect(statusOf("Beth Present")).toBe("Checked in")
  })
})

describe("undoing a check-in or a check-out", () => {
  it("puts a checked-in camper back to registered once staff confirm", async () => {
    await showDashboard()

    const dialog = await chooseFromRowMenu("Beth Present", "Undo check in")
    fireEvent.click(within(dialog).getByRole("button", { name: "Undo check in" }))

    await waitFor(() => expect(statusOf("Beth Present")).toBe("Registered"))
    expect(fake.rpcOk).toHaveBeenCalledWith("undo_check_in", { reg: "c2" })
    expect(fake.toast.success).toHaveBeenCalledWith("Check-in successfully undone")
  })

  it("brings a camper who checked out back on site once staff confirm", async () => {
    await showDashboard()

    const dialog = await chooseFromRowMenu("Caleb Departed", "Undo check out")
    fireEvent.click(within(dialog).getByRole("button", { name: "Undo check out" }))

    await waitFor(() => expect(statusOf("Caleb Departed")).toBe("Checked in"))
    expect(fake.rpcOk).toHaveBeenCalledWith("undo_check_out", { attendee: "c3" })
  })

  it("leaves everything as it was when staff back out", async () => {
    await showDashboard()

    const dialog = await chooseFromRowMenu("Beth Present", "Undo check in")
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(fake.rpcOk).not.toHaveBeenCalled()
    expect(statusOf("Beth Present")).toBe("Checked in")
  })
})

describe("cancelling a registration", () => {
  it("removes the camper from the roster once staff confirm", async () => {
    await showDashboard()

    const dialog = await chooseFromRowMenu("Aaron Registered", "Cancel registration")
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel registration" }))

    await waitFor(() => expect(screen.queryByText("Aaron Registered")).toBeNull())
    expect(fake.rpcOk).toHaveBeenCalledWith("cancel_registration", { attendee: "c1" })
    expect(fake.toast.success).toHaveBeenCalledWith("Registration successfully cancelled")
  })

  it("keeps the registration when staff choose Keep registration", async () => {
    await showDashboard()

    const dialog = await chooseFromRowMenu("Aaron Registered", "Cancel registration")
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep registration" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(fake.rpcOk).not.toHaveBeenCalled()
    expect(screen.getByText("Aaron Registered")).toBeTruthy()
  })
})

describe("moving a camper to the facilitators", () => {
  beforeEach(() => {
    fillBrowserGaps()
    fake.superAdmin = true
    allCampuses.splice(0, allCampuses.length, "Karen", "Lavington")
    facilitatorTeams.splice(0, facilitatorTeams.length, "Worship", "Kitchen crew")
  })
  afterEach(() => {
    fake.superAdmin = false
  })

  const openMove = async () => {
    await showDashboard()
    return chooseFromRowMenu("Dina Adult", "Move to facilitators")
  }

  it("is offered to a Super admin for any camper who hasn't checked in, whatever their age, and nobody else", async () => {
    await showDashboard()
    openRowMenu("Dina Adult")
    expect(await screen.findByRole("menuitem", { name: "Move to facilitators" })).toBeTruthy()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" })
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" })
    openRowMenu("Aaron Registered") // 16: an MYF camper can serve too
    expect(await screen.findByRole("menuitem", { name: "Move to facilitators" })).toBeTruthy()
  })

  it("is not offered to staff who aren't a Super admin", async () => {
    fake.superAdmin = false
    await showDashboard()
    openRowMenu("Dina Adult")
    await screen.findByRole("menuitem", { name: "Edit details" })
    expect(screen.queryByRole("menuitem", { name: "Move to facilitators" })).toBeNull()
  })

  it("asks for the team, sends the move and takes them off the camper roster", async () => {
    const dialog = await openMove()
    const move = within(dialog).getByRole("button", { name: "Move to facilitators" })
    expect(move.hasAttribute("disabled")).toBe(true) // the camp and campus start as theirs; the team has to be chosen
    await chooseFromSelect(within(dialog).getAllByRole("combobox")[0], "Worship")
    fireEvent.click(move)

    await waitFor(() => expect(screen.queryByText("Dina Adult")).toBeNull())
    expect(fake.rpcOk).toHaveBeenCalledWith("move_camper_to_facilitator", { camper: "c4", team: "Worship", serving: "MYA", campus: "Karen" })
    expect(fake.toast.success).toHaveBeenCalledWith("Dina Adult successfully moved to facilitators")
  })

  it("keeps them as a camper and says why when the database refuses", async () => {
    fake.rpcOk.mockRejectedValueOnce(new ApiError("MYA is full."))
    const dialog = await openMove()
    await chooseFromSelect(within(dialog).getAllByRole("combobox")[0], "Worship")
    fireEvent.click(within(dialog).getByRole("button", { name: "Move to facilitators" }))

    await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("MYA is full."))
    expect(screen.getAllByRole("row").some((row) => row.textContent?.includes("Dina Adult"))).toBe(true)
    expect(screen.getByRole("dialog")).toBeTruthy() // still open, so they can change the choice and try again
  })
})

describe("changing a facilitator's team and camp", () => {
  beforeEach(() => {
    fake.superAdmin = true
    facilitatorTeams.splice(0, facilitatorTeams.length, "Media team", "Worship")
  })
  afterEach(() => {
    fake.superAdmin = false
  })

  it("is offered to a Super admin on a facilitator's row, and not on a camper's", async () => {
    await showDashboard()
    openRowMenu("Fay Helper")
    expect(await screen.findByRole("menuitem", { name: "Change team" })).toBeTruthy()
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" })
    openRowMenu("Dina Adult")
    await screen.findByRole("menuitem", { name: "Edit details" })
    expect(screen.queryByRole("menuitem", { name: "Change team" })).toBeNull()
  })

  it("is not offered to staff who aren't a Super admin", async () => {
    fake.superAdmin = false
    await showDashboard()
    openRowMenu("Fay Helper")
    await screen.findByRole("menuitem", { name: "Edit details" })
    expect(screen.queryByRole("menuitem", { name: "Change team" })).toBeNull()
  })

  it("starts on what they have now, offers the camp setting too, and sends the new team and camp", async () => {
    await showDashboard()
    const dialog = await chooseFromRowMenu("Fay Helper", "Change team")
    const save = within(dialog).getByRole("button", { name: "Save changes" })
    expect(save.hasAttribute("disabled")).toBe(true) // nothing is different yet
    const [team, serving] = within(dialog).getAllByRole("combobox")
    expect(team.textContent).toContain("Media team")
    expect(serving.textContent).toContain("MYF")
    await chooseFromSelect(team, "Worship")
    await chooseFromSelect(serving, "Both camps")
    fireEvent.click(save)

    await waitFor(() => expect(fake.rpcOk).toHaveBeenCalledWith("change_facilitator_team", { facilitator: "f1", team: "Worship", serving: "Both" }))
    expect(fake.toast.success).toHaveBeenCalledWith("Fay Helper's team successfully changed")
  })

  it("keeps the dialog open and says why when the database refuses", async () => {
    fake.rpcOk.mockRejectedValueOnce(new ApiError("MYA is full."))
    await showDashboard()
    const dialog = await chooseFromRowMenu("Fay Helper", "Change team")
    await chooseFromSelect(within(dialog).getAllByRole("combobox")[1], "MYA")
    fireEvent.click(within(dialog).getByRole("button", { name: "Save changes" }))

    await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("MYA is full."))
    expect(screen.getByRole("dialog")).toBeTruthy() // still open, so they can change the choice and try again
  })
})
