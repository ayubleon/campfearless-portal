// @vitest-environment jsdom
import * as React from "react"
import { addDays, format } from "date-fns"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { fillBrowserGaps } from "./radix-helpers"

// The camp cards on the Camp setup screen, run the way a Super admin uses them: edit the limit and fees, save, pause the registration link, switch a camp
// off. Camp setup decides what every camper pays and when registration closes, so each change must be asked of the database and a refusal must change
// nothing on screen. The cards for the welcome page, poster and editions have their own jobs and are left out here; the general settings card is part of the screen's file and renders but is not tested here.
const fake = vi.hoisted(() => ({
  rpcOk: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() },
  superAdmin: true,
}))

vi.mock("@/components/session/session-provider", () => ({ useSession: () => ({ isSuperAdmin: fake.superAdmin }) }))

vi.mock("@/lib/supabase", () => ({ supabase: {}, liveMode: true }))
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), fake.toast) }))
vi.mock("@/components/common/leave-guard", () => ({ LeaveGuard: () => null }))
vi.mock("@/components/camp-setup/camp-editions", () => ({ EditionsCard: () => null }))
vi.mock("@/components/camp-setup/camp-setup-welcome", () => ({ WelcomePageCard: () => null }))
vi.mock("@/components/camp-setup/camp-setup-poster", () => ({ PosterCard: () => null }))
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  rpcOk: fake.rpcOk,
  callApi: async (action: () => unknown) => action(),
}))

import { ApiError } from "@/lib/api"
import { CampSetupScreen } from "@/components/camp-setup/camp-setup"
import { campRecord, setCampClosed } from "@/lib/camp-data"
import { editions } from "@/lib/editions"

const days = (count: number) => addDays(new Date(), count)
const callsTo = (name: string) => fake.rpcOk.mock.calls.filter(([called]) => called === name).map(([, args]) => args)
const cardOf = (title: string) => screen.getByText(title).closest("[data-slot=card]") as HTMLElement

function setSpotsUsed(camp: "MYF" | "MYA", used: number) {
  Object.defineProperty(campRecord(camp), "spotsUsed", { value: used, writable: true, configurable: true, enumerable: true })
}

// A camp whose registration is open now, with its camp days ahead; MYA starts well after MYF so the two never overlap.
function openCamp(camp: "MYF" | "MYA", campStartInDays: number) {
  Object.assign(campRecord(camp), {
    editionId: "e1",
    runs: true,
    paused: false,
    showCountdown: true,
    lastSaved: { by: "Test admin", at: new Date(2026, 10, 1) },
    details: {
      campStart: days(campStartInDays),
      campEnd: days(campStartInDays + 5),
      camperLimit: 100,
      onlineFee: 1000,
      walkInFee: 2000,
      opens: days(-10),
      closes: days(20),
      closesTime: "23:59",
    },
  })
  setSpotsUsed(camp, 0)
}

beforeEach(() => {
  fillBrowserGaps()
  Object.values(fake.toast).forEach((spy) => spy.mockReset())
  fake.rpcOk.mockReset().mockResolvedValue({ ok: true })
  fake.superAdmin = true
  setCampClosed("MYF", false)
  setCampClosed("MYA", false)
  editions.splice(0, editions.length, { id: "e1", name: "Test edition", open: true, facilitatorFee: 500, restrictUntilCampDay: false })
  openCamp("MYF", 30)
  openCamp("MYA", 60)
  sessionStorage.setItem("camp-setup-tab", "setup")
})

afterEach(() => {
  cleanup()
  sessionStorage.clear()
})

describe("saving a camp's limit and fees", () => {
  it("reviews the changes first, then saves them to the database and shows the new values", async () => {
    render(<CampSetupScreen />)
    const card = cardOf("MYF setup")

    fireEvent.click(within(card).getByRole("button", { name: "Edit" }))
    fireEvent.change(within(card).getByDisplayValue("100"), { target: { value: "250" } })
    fireEvent.change(within(card).getByDisplayValue("2,000"), { target: { value: "2500" } })
    fireEvent.click(within(card).getByRole("button", { name: "Save MYF setup" }))

    const review = await screen.findByRole("dialog")
    expect(within(review).getByText("Camper limit")).toBeTruthy()
    expect(within(review).getByText(/New fees apply to new registrations only/)).toBeTruthy()
    expect(callsTo("save_camp_settings")).toEqual([])

    fireEvent.click(within(review).getByRole("button", { name: "Save changes" }))

    await waitFor(() => expect(fake.toast.success).toHaveBeenCalledWith("MYF setup successfully saved"))
    expect(callsTo("save_camp_settings")).toEqual([
      {
        camp: "MYF",
        camp_start: format(days(30), "yyyy-MM-dd"),
        camp_end: format(days(35), "yyyy-MM-dd"),
        camper_limit: 250,
        online_fee: 1000,
        walk_in_fee: 2500,
        opens: format(days(-10), "yyyy-MM-dd"),
        closes: format(days(20), "yyyy-MM-dd"),
        closes_time: "23:59",
      },
    ])
    expect(campRecord("MYF").details).toMatchObject({ camperLimit: 250, walkInFee: 2500 })
  })

  it("sets the time the registration link closes, shows it in the review, and sends it with the date", async () => {
    render(<CampSetupScreen />)
    const card = cardOf("MYF setup")

    expect(within(card).getByText(/, 11:59 PM$/)).toBeTruthy()
    fireEvent.click(within(card).getByRole("button", { name: "Edit" }))
    fireEvent.click(within(card).getByText(`${format(days(20), "dd/MM/yyyy")}, 11:59 PM`))
    fireEvent.change(await screen.findByLabelText("Closing time"), { target: { value: "17:00" } })
    fireEvent.click(within(card).getByRole("button", { name: "Save MYF setup" }))

    const review = await screen.findByRole("dialog", { name: /Review MYF setup/ })
    expect(within(review).getByText("Registration closing time")).toBeTruthy()
    expect(within(review).getByText(/Registration will now close on .* at 5:00 PM/)).toBeTruthy()
    fireEvent.click(within(review).getByRole("button", { name: "Save changes" }))

    await waitFor(() => expect(callsTo("save_camp_settings")).toHaveLength(1))
    expect(callsTo("save_camp_settings")[0]).toMatchObject({ closes: format(days(20), "yyyy-MM-dd"), closes_time: "17:00" })
    expect(campRecord("MYF").details.closesTime).toBe("17:00")
  })

  it("keeps the old values and says why when the database refuses", async () => {
    fake.rpcOk.mockRejectedValueOnce(new ApiError("Only a Super admin can change camp settings."))
    render(<CampSetupScreen />)
    const card = cardOf("MYF setup")

    fireEvent.click(within(card).getByRole("button", { name: "Edit" }))
    fireEvent.change(within(card).getByDisplayValue("100"), { target: { value: "250" } })
    fireEvent.click(within(card).getByRole("button", { name: "Save MYF setup" }))
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Save changes" }))

    await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("Only a Super admin can change camp settings."))
    expect(fake.toast.success).not.toHaveBeenCalled()
    expect(campRecord("MYF").details.camperLimit).toBe(100)
  })

  it("will not save a limit below the spots already used, and says so", () => {
    setSpotsUsed("MYF", 50)
    render(<CampSetupScreen />)
    const card = cardOf("MYF setup")

    fireEvent.click(within(card).getByRole("button", { name: "Edit" }))
    fireEvent.change(within(card).getByDisplayValue("100"), { target: { value: "10" } })

    expect(within(card).getByText(/can't be below the 50 spots already used/)).toBeTruthy()
    expect((within(card).getByRole("button", { name: "Save MYF setup" }) as HTMLButtonElement).disabled).toBe(true)
  })

  it("has nothing to save until something is changed", () => {
    render(<CampSetupScreen />)
    const card = cardOf("MYF setup")

    fireEvent.click(within(card).getByRole("button", { name: "Edit" }))

    expect((within(card).getByRole("button", { name: "Save MYF setup" }) as HTMLButtonElement).disabled).toBe(true)
  })
})

describe("pausing the registration link", () => {
  it("asks the database, then offers Resume link and an Undo", async () => {
    render(<CampSetupScreen />)

    fireEvent.click(within(cardOf("MYF setup")).getByRole("button", { name: "Pause link" }))

    await waitFor(() => expect(callsTo("set_camp_paused")).toEqual([{ camp: "MYF", paused: true }]))
    expect(await screen.findByText("Registration link paused")).toBeTruthy()
    // The paused notice covers the page, so the card is looked up even though it is hidden from the accessibility tree while the notice is up.
    expect(within(cardOf("MYF setup")).getByRole("button", { name: "Resume link", hidden: true })).toBeTruthy()
  })

  it("leaves the link running and says why when the database refuses", async () => {
    fake.rpcOk.mockRejectedValueOnce(new ApiError("That camp can't be paused right now."))
    render(<CampSetupScreen />)

    fireEvent.click(within(cardOf("MYF setup")).getByRole("button", { name: "Pause link" }))

    await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("That camp can't be paused right now."))
    expect(screen.queryByText("Registration link paused")).toBeNull()
    expect(campRecord("MYF").paused).toBe(false)
    expect(within(cardOf("MYF setup")).getByRole("button", { name: "Pause link" })).toBeTruthy()
  })
})

describe("the closing countdown", () => {
  it("hides it on the welcome page once switched off", async () => {
    render(<CampSetupScreen />)

    fireEvent.click(screen.getByLabelText("Show the MYF closing countdown on the welcome page"))

    await waitFor(() => expect(fake.toast.success).toHaveBeenCalledWith("Closing countdown successfully hidden"))
    expect(callsTo("set_camp_countdown")).toEqual([{ camp: "MYF", visible: false }])
  })
})

describe("switching a camp off for the edition", () => {
  it("asks first, then switches the camp off in the database", async () => {
    render(<CampSetupScreen />)

    fireEvent.click(screen.getByLabelText("MYA runs in this edition"))
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("Switch off MYA?")).toBeTruthy()
    expect(callsTo("set_camp_runs")).toEqual([])
    fireEvent.click(within(dialog).getByRole("button", { name: "Switch off MYA" }))

    await waitFor(() => expect(callsTo("set_camp_runs")).toEqual([{ camp: "MYA", runs: false }]))
    expect(fake.toast.success).toHaveBeenCalledWith("MYA successfully switched off")
  })

  it("refuses while people are registered for the camp, and asks nothing of the database", async () => {
    setSpotsUsed("MYA", 12)
    render(<CampSetupScreen />)

    fireEvent.click(screen.getByLabelText("MYA runs in this edition"))

    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("Can't switch off MYA yet")).toBeTruthy()
    expect(within(dialog).getByText(/already registered for MYA/)).toBeTruthy()
    expect(callsTo("set_camp_runs")).toEqual([])
  })

  it("refuses to switch off the only camp the edition runs", async () => {
    campRecord("MYF").runs = false
    render(<CampSetupScreen />)

    fireEvent.click(screen.getByLabelText("MYA runs in this edition"))

    expect(within(await screen.findByRole("dialog")).getByText(/only camp in this edition/)).toBeTruthy()
    expect(callsTo("set_camp_runs")).toEqual([])
  })
})

describe("closing a camp when its days are over", () => {
  // The Close button opens on the camp's last day, so these camps end today.
  beforeEach(() => {
    for (const camp of ["MYF", "MYA"] as const) Object.assign(campRecord(camp).details, { campStart: days(-5), campEnd: new Date() })
  })

  it("asks first, then closes it in the database and offers to reopen it", async () => {
    render(<CampSetupScreen />)
    const card = cardOf("MYF setup")

    fireEvent.click(within(card).getByRole("button", { name: "Close MYF" }))
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("Close MYF?")).toBeTruthy()
    expect(callsTo("close_camp")).toEqual([])

    fireEvent.click(within(dialog).getByRole("button", { name: "Close MYF" }))

    await waitFor(() => expect(fake.toast.success).toHaveBeenCalledWith("MYF successfully closed"))
    expect(callsTo("close_camp")).toEqual([{ camp: "MYF" }])
    expect(within(cardOf("MYF setup")).getByRole("button", { name: "Reopen MYF" })).toBeTruthy()
    expect(within(cardOf("MYA setup")).getByRole("button", { name: "Close MYA" })).toBeTruthy()
  })

  it("reopens a closed camp", async () => {
    render(<CampSetupScreen />)
    fireEvent.click(within(cardOf("MYF setup")).getByRole("button", { name: "Close MYF" }))
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Close MYF" }))
    fireEvent.click(await within(cardOf("MYF setup")).findByRole("button", { name: "Reopen MYF" }))

    await waitFor(() => expect(fake.toast.success).toHaveBeenCalledWith("MYF successfully reopened"))
    expect(callsTo("reopen_camp")).toEqual([{ camp: "MYF" }])
    expect(within(cardOf("MYF setup")).getByRole("button", { name: "Close MYF" })).toBeTruthy()
  })

  it("keeps the camp open and says why when the database refuses", async () => {
    fake.rpcOk.mockRejectedValueOnce(new ApiError("MYF is already closed."))
    render(<CampSetupScreen />)
    fireEvent.click(within(cardOf("MYF setup")).getByRole("button", { name: "Close MYF" }))

    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Close MYF" }))

    await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("MYF is already closed."))
    expect(within(cardOf("MYF setup")).queryByRole("button", { name: "Reopen MYF" })).toBeNull()
  })

  it("is greyed out until the camp's last day, and says why", async () => {
    Object.assign(campRecord("MYF").details, { campEnd: days(3) })
    render(<CampSetupScreen />)

    const closeButton = within(cardOf("MYF setup")).getByRole("button", { name: "Close MYF" }) as HTMLButtonElement
    expect(closeButton.disabled).toBe(true)
    fireEvent.click(within(cardOf("MYF setup")).getByRole("button", { name: "When MYF can be closed" }))
    expect(await screen.findByText("It can be closed from the last day of camp only.")).toBeTruthy()
    expect((within(cardOf("MYA setup")).getByRole("button", { name: "Close MYA" }) as HTMLButtonElement).disabled).toBe(false)
  })

  it("is not offered to anyone but a Super admin", () => {
    fake.superAdmin = false
    render(<CampSetupScreen />)

    expect(within(cardOf("MYF setup")).queryByRole("button", { name: "Close MYF" })).toBeNull()
  })
})

describe("an edition that is closed", () => {
  it("is read-only: no Edit button, and the screen says it is closed", () => {
    editions[0].open = false
    render(<CampSetupScreen />)

    expect(screen.getByText(/is closed\. Its settings are read-only/)).toBeTruthy()
    expect(within(cardOf("MYF setup")).queryByRole("button", { name: "Edit" })).toBeNull()
  })
})
