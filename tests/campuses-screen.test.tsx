// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { chooseFromSelect, fillBrowserGaps } from "./radix-helpers"

// The Campuses and networks screen, run the way a Super admin keeps the list tidy: add a network or a campus, rename, move a campus to another network,
// delete. Each change is asked of the database, and the screen is read again afterwards so it carries the real list. Deleting is the careful one: the
// dialog must say what happens to campers already registered, and a network that still has campuses must not be deleted at all.
const fake = vi.hoisted(() => ({
  rpcOk: vi.fn(),
  refreshData: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() },
}))

vi.mock("@/lib/supabase", () => ({ supabase: {}, liveMode: true }))
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), fake.toast) }))
vi.mock("@/components/session/session-provider", () => ({ useSession: () => ({ refreshData: fake.refreshData }) }))
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  rpcOk: fake.rpcOk,
  callApi: async (action: () => unknown) => action(),
}))

import { CampusesAndNetworksScreen } from "@/components/campuses/campuses-and-networks"
import { campusMeta, campusesByNetwork, initialNetworks } from "@/lib/campuses"

const callsTo = (name: string) => fake.rpcOk.mock.calls.filter(([called]) => called === name).map(([, args]) => args)
const openMenu = (label: string) => fireEvent.keyDown(screen.getByRole("button", { name: label }), { key: "Enter" })
const chooseMenuItem = async (name: string) => fireEvent.click(await screen.findByRole("menuitem", { name }))
const summaryOf = (label: string) => screen.getByText(label).previousElementSibling!.textContent

beforeEach(() => {
  fillBrowserGaps()
  localStorage.clear()
  Object.values(fake.toast).forEach((spy) => spy.mockReset())
  fake.rpcOk.mockReset().mockResolvedValue({ ok: true })
  fake.refreshData.mockReset().mockResolvedValue(undefined)
  initialNetworks.splice(
    0,
    initialNetworks.length,
    { id: "n-limitless", name: "Limitless" },
    { id: "n-catalyst", name: "Catalyst" },
    { id: "n-empty", name: "Newcomers" }
  )
  for (const key of Object.keys(campusesByNetwork)) delete campusesByNetwork[key]
  Object.assign(campusesByNetwork, { "n-limitless": ["Chuka", "Donholm"], "n-catalyst": ["Lavington"], "n-empty": [] })
  for (const key of Object.keys(campusMeta)) delete campusMeta[key]
  Object.assign(campusMeta, { Chuka: { id: "c-chuka", campers: 12 }, Donholm: { id: "c-donholm", campers: 0 }, Lavington: { id: "c-lavington", campers: 3 } })
})

afterEach(cleanup)

describe("reading the list", () => {
  it("counts the networks and campuses and shows each network with its campuses, A to Z", () => {
    render(<CampusesAndNetworksScreen />)
    expect(summaryOf("Networks")).toBe("3")
    expect(summaryOf("Campuses")).toBe("3")
    const headings = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)
    expect(headings).toEqual(["Catalyst", "Limitless", "Newcomers"])
    expect(screen.getByRole("button", { name: "Actions for Chuka" })).toBeTruthy()
    expect(screen.getByText("No campuses yet.")).toBeTruthy()
  })

  it("narrows the list by a campus name, or by a network name to show all its campuses", () => {
    render(<CampusesAndNetworksScreen />)
    fireEvent.change(screen.getByLabelText("Search by campus or network"), { target: { value: "chuka" } })
    expect(screen.getByRole("button", { name: "Actions for Chuka" })).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Actions for Donholm" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Actions for Lavington" })).toBeNull()
    fireEvent.change(screen.getByLabelText("Search by campus or network"), { target: { value: "limitless" } })
    expect(screen.getByRole("button", { name: "Actions for Chuka" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "Actions for Donholm" })).toBeTruthy()
    fireEvent.change(screen.getByLabelText("Search by campus or network"), { target: { value: "zzz" } })
    expect(screen.getByText("No campuses match your search.")).toBeTruthy()
  })

  it("switches to a list and remembers that choice on this device", () => {
    const { unmount } = render(<CampusesAndNetworksScreen />)
    fireEvent.click(screen.getByRole("button", { name: "Show as list" }))
    expect(screen.getByText("Chuka").closest("tr")).not.toBeNull()
    expect(localStorage.getItem("campus-view")).toBe("list")
    unmount()
    render(<CampusesAndNetworksScreen />)
    expect(screen.getByRole("button", { name: "Show as list" }).getAttribute("aria-pressed")).toBe("true")
  })
})

describe("adding and renaming", () => {
  it("adds a network, then reads the lists again", async () => {
    render(<CampusesAndNetworksScreen />)
    fireEvent.click(screen.getByRole("button", { name: "Add network" }))
    const dialog = await screen.findByRole("dialog")
    expect((within(dialog).getByRole("button", { name: "Add network" }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(within(dialog).getByLabelText("Network name"), { target: { value: "  Pioneers  " } })
    fireEvent.click(within(dialog).getByRole("button", { name: "Add network" }))
    await waitFor(() => expect(callsTo("add_network")).toEqual([{ name: "Pioneers" }]))
    await waitFor(() => expect(fake.refreshData).toHaveBeenCalledWith(["campuses", "records"]))
    expect(fake.toast.success).toHaveBeenCalledWith("Network successfully added")
  })

  it("refuses a name that is already taken, whatever its capitals", async () => {
    render(<CampusesAndNetworksScreen />)
    fireEvent.click(screen.getByRole("button", { name: "Add network" }))
    const dialog = await screen.findByRole("dialog")
    fireEvent.change(within(dialog).getByLabelText("Network name"), { target: { value: "LIMITLESS" } })
    expect(within(dialog).getByText("A network with this name already exists.")).toBeTruthy()
    expect((within(dialog).getByRole("button", { name: "Add network" }) as HTMLButtonElement).disabled).toBe(true)
    expect(callsTo("add_network")).toEqual([])
  })

  it("adds a campus to the network it was started from", async () => {
    render(<CampusesAndNetworksScreen />)
    openMenu("More actions for Newcomers")
    await chooseMenuItem("Add campus to network")
    const dialog = await screen.findByRole("dialog")
    fireEvent.change(within(dialog).getByLabelText("Campus name"), { target: { value: "Kizazi" } })
    fireEvent.click(within(dialog).getByRole("button", { name: "Add campus" }))
    await waitFor(() => expect(callsTo("add_campus")).toEqual([{ name: "Kizazi", network: "n-empty" }]))
  })

  it("renames a campus, and does not allow the name it already has", async () => {
    render(<CampusesAndNetworksScreen />)
    fireEvent.keyDown(screen.getByRole("button", { name: "Actions for Chuka" }), { key: "Enter" })
    await chooseMenuItem("Rename campus")
    const dialog = await screen.findByRole("dialog")
    expect((within(dialog).getByRole("button", { name: "Save name" }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(within(dialog).getByLabelText("Name"), { target: { value: "Chuka East" } })
    fireEvent.click(within(dialog).getByRole("button", { name: "Save name" }))
    await waitFor(() => expect(callsTo("rename_campus")).toEqual([{ campus: "c-chuka", name: "Chuka East" }]))
  })

  it("leaves everything as it was when the database refuses", async () => {
    fake.rpcOk.mockRejectedValue(new Error("refused"))
    render(<CampusesAndNetworksScreen />)
    fireEvent.click(screen.getByRole("button", { name: "Add network" }))
    const dialog = await screen.findByRole("dialog")
    fireEvent.change(within(dialog).getByLabelText("Network name"), { target: { value: "Pioneers" } })
    fireEvent.click(within(dialog).getByRole("button", { name: "Add network" }))
    await waitFor(() => expect(fake.toast.error).toHaveBeenCalled())
    expect(fake.refreshData).not.toHaveBeenCalled()
    expect(screen.getByRole("dialog")).toBeTruthy()
  })
})

describe("moving a campus", () => {
  it("moves it to another network, and only once a different one is chosen", async () => {
    render(<CampusesAndNetworksScreen />)
    fireEvent.keyDown(screen.getByRole("button", { name: "Actions for Lavington" }), { key: "Enter" })
    await chooseMenuItem("Move to network…")
    const dialog = await screen.findByRole("dialog")
    expect((within(dialog).getByRole("button", { name: "Move campus" }) as HTMLButtonElement).disabled).toBe(true)
    await chooseFromSelect(within(dialog).getByRole("combobox"), "Limitless")
    fireEvent.click(within(dialog).getByRole("button", { name: "Move campus" }))
    await waitFor(() => expect(callsTo("move_campus")).toEqual([{ campus: "c-lavington", network: "n-limitless" }]))
  })
})

describe("deleting", () => {
  it("warns that campers already registered keep a campus that is deleted, then deletes it", async () => {
    render(<CampusesAndNetworksScreen />)
    fireEvent.keyDown(screen.getByRole("button", { name: "Actions for Chuka" }), { key: "Enter" })
    await chooseMenuItem("Delete campus")
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("12 campers")).toBeTruthy()
    expect(within(dialog).getByText("Chuka (deleted)")).toBeTruthy()
    expect(callsTo("delete_campus")).toEqual([])
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete campus" }))
    await waitFor(() => expect(callsTo("delete_campus")).toEqual([{ campus: "c-chuka" }]))
  })

  it("says a campus nobody registered at is removed completely", async () => {
    render(<CampusesAndNetworksScreen />)
    fireEvent.keyDown(screen.getByRole("button", { name: "Actions for Donholm" }), { key: "Enter" })
    await chooseMenuItem("Delete campus")
    expect(await screen.findByText(/No camper has registered at/)).toBeTruthy()
  })

  it("won't delete a network that still has campuses, and offers no way to try", async () => {
    render(<CampusesAndNetworksScreen />)
    openMenu("More actions for Limitless")
    await chooseMenuItem("Delete network")
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("Can't delete Limitless yet")).toBeTruthy()
    expect(within(dialog).queryByRole("button", { name: "Delete network" })).toBeNull()
    fireEvent.click(within(dialog).getByRole("button", { name: "Got it" }))
    expect(callsTo("delete_network")).toEqual([])
  })

  it("deletes a network with no campuses", async () => {
    render(<CampusesAndNetworksScreen />)
    openMenu("More actions for Newcomers")
    await chooseMenuItem("Delete network")
    fireEvent.click(await screen.findByRole("button", { name: "Delete network" }))
    await waitFor(() => expect(callsTo("delete_network")).toEqual([{ network: "n-empty" }]))
  })
})
