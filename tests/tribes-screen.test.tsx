// @vitest-environment jsdom
import * as React from "react"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { makeCamper } from "./fixtures"
import { chooseFromSelect, fillBrowserGaps } from "./radix-helpers"

// The Tribes screen as a Super admin uses it: see how the tribes stand, preview and apply a rebalance, and set tribes up. The database is stood in for by a
// small fake. A person who cannot manage tribes must see the standings but no Rebalance button and no Setup tab.
const fake = vi.hoisted(() => ({
  rpcCall: vi.fn(),
  rpcOk: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() },
  permissions: new Set<string>(),
}))

vi.mock("@/lib/supabase", () => ({ supabase: {}, liveMode: true }))
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), fake.toast) }))
vi.mock("@/components/session/session-provider", () => ({
  useSession: () => ({
    can: (permission: string) => fake.permissions.has(permission),
    isSuperAdmin: true,
    canSeeCamp: () => true,
    refreshData: async () => undefined,
  }),
}))
vi.mock("@/components/common/edition-scope", () => ({ EditionScope: ({ children }: { children: React.ReactNode }) => <>{children}</> }))
vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  rpcCall: fake.rpcCall,
  rpcOk: fake.rpcOk,
  callApi: async (action: () => unknown) => action(),
}))

import { TribesScreen } from "@/components/tribes/tribes"
import { campRecord } from "@/lib/camp-data"
import { currentEditionIds } from "@/lib/editions"
import { campers } from "@/lib/records"
import { TooltipProvider } from "@/ui/tooltip"

const standing = (id: string, name: string, colour: string, girls: number, boys: number) => ({
  id,
  name,
  colour,
  girls,
  boys,
  arrived: 0,
  younger: 0,
  older: 0,
  campuses: { Karen: girls + boys },
})
const tribes = [standing("t1", "Lions", "#dc2626", 3, 2), standing("t2", "Eagles", "#2563eb", 2, 3)]
// What the database says MYF's tribes are; a test that needs a different camp sets this before showing the screen.
let myfTribes = tribes
let myfRemovals: { id: string; removed: string; removedColour: string; moved: number; swaps: { camper: string; toTribe: string; toColour: string }[] }[] = []
const threeTribesForTests = [standing("t1", "Lions", "#dc2626", 3, 2), standing("t2", "Eagles", "#2563eb", 2, 3), standing("t3", "Hawks", "#16a34a", 3, 2)]
const campState = (camp: string, own: ReturnType<typeof standing>[]) => ({
  camp,
  spreadCampuses: true,
  spreadSiblings: true,
  ageSplit: null,
  canCopy: false,
  tribes: own,
  unassignedGirls: 1,
  unassignedBoys: 0,
  removals: camp === "MYF" ? myfRemovals : [],
})

function fakeDatabase(name: string, args: Record<string, unknown>) {
  if (name === "tribes_state") return { data: { ok: true, editionId: "e1", camps: [campState("MYF", myfTribes), campState("MYA", [])] }, error: null }
  if (name === "plan_tribes")
    return { data: { ok: true, applied: args.apply, moved: 1, placed: 11, ageSplit: null, tribes, unassignedGirls: 0, unassignedBoys: 0 }, error: null }
  if (name === "undo_tribe_removal") {
    myfTribes = threeTribesForTests
    myfRemovals = []
    return { data: { ok: true, restored: 5, restoredArrived: 1, notRestored: 1 }, error: null }
  }
  if (name === "remove_tribe") {
    const gone = myfTribes.find((tribe) => tribe.id === args.tribe)!
    const remaining = myfTribes.filter((tribe) => tribe !== gone)
    const moved = [
      { attendeeId: "c1", name: "Amani Otieno", arrived: true, toTribeId: remaining[0].id, toTribe: remaining[0].name, toColour: remaining[0].colour },
      { attendeeId: "c2", name: "Zawadi Mwangi", arrived: false, toTribeId: remaining[1].id, toTribe: remaining[1].name, toColour: remaining[1].colour },
    ]
    if (args.apply) {
      myfTribes = remaining // the database now has one tribe fewer, so the screen's next read shows that
      myfRemovals = [
        {
          id: "r1",
          removed: gone.name,
          moved: moved.length,
          removedColour: gone.colour,
          swaps: [{ camper: "Amani Otieno", toTribe: remaining[0].name, toColour: remaining[0].colour }],
        },
      ]
    }
    return {
      data: {
        ok: true,
        applied: args.apply,
        removalId: args.apply ? "r1" : null,
        removed: gone.name,
        removedColour: gone.colour,
        arrivedCount: 1,
        moved,
        ageSplit: null,
        tribes: remaining,
        unassignedGirls: 0,
        unassignedBoys: 0,
      },
      error: null,
    }
  }
  throw new Error(`Unexpected database call: ${name} ${JSON.stringify(args)}`)
}
const callsTo = (name: string) => fake.rpcCall.mock.calls.filter(([called]) => called === name).map(([, args]) => args)
const openTab = async (name: string) => {
  const tab = await screen.findByRole("tab", { name })
  fireEvent.mouseDown(tab, { button: 0 })
  fireEvent.keyDown(tab, { key: "Enter" })
}

beforeEach(() => {
  myfTribes = tribes
  myfRemovals = []
  campers.splice(0, campers.length)
  fillBrowserGaps()
  Object.values(fake.toast).forEach((spy) => spy.mockReset())
  fake.permissions = new Set(["view-records", "manage-tribes"])
  fake.rpcCall.mockReset().mockImplementation(async (name: string, args: Record<string, unknown> = {}) => fakeDatabase(name, args))
  fake.rpcOk.mockReset().mockResolvedValue({ ok: true })
})
afterEach(cleanup)

const showScreen = () =>
  render(
    <TooltipProvider>
      <TribesScreen />
    </TooltipProvider>
  )

describe("the Tribes screen", () => {
  it("leads with who is still waiting, then shows each tribe's size and makeup", async () => {
    showScreen()
    expect(await screen.findByText("1 camper isn't in a tribe yet")).toBeTruthy()
    const lions = screen.getByRole("button", { name: "Lions: 5 campers" })
    expect(lions.textContent).toContain("3 Female · 2 Male")
    expect(screen.getByText("The tribes are evenly balanced.")).toBeTruthy()
  })

  it("says so when everyone has a tribe", async () => {
    fake.rpcCall.mockImplementation(async (name: string) =>
      name === "tribes_state"
        ? { data: { ok: true, editionId: "e1", camps: [{ ...campState("MYF", tribes), unassignedGirls: 0 }] }, error: null }
        : { data: { ok: true }, error: null }
    )
    showScreen()
    expect(await screen.findByText("Everyone is in a tribe")).toBeTruthy()
  })

  it("warns when the tribes are uneven", async () => {
    fake.rpcCall.mockImplementation(async () => ({
      data: { ok: true, editionId: "e1", camps: [campState("MYF", [standing("t1", "Lions", "#dc2626", 6, 2), standing("t2", "Eagles", "#2563eb", 2, 3)])] },
      error: null,
    }))
    showScreen()
    expect(await screen.findByText(/Female campers differ by up to 4 between tribes and Male campers by up to 1/)).toBeTruthy()
  })

  it("previews a rebalance without applying it, then applies it on request", async () => {
    showScreen()
    fireEvent.click(await screen.findByRole("button", { name: "Rebalance now" }))
    const dialog = await screen.findByRole("dialog")
    await within(dialog).findByText(/will be placed or moved/)
    expect(callsTo("plan_tribes")).toEqual([{ camp: "MYF", apply: false }])
    fireEvent.click(within(dialog).getByRole("button", { name: "Apply" }))
    await waitFor(() => expect(callsTo("plan_tribes")).toContainEqual({ camp: "MYF", apply: true }))
    await waitFor(() => expect(fake.toast.success).toHaveBeenCalledWith("Tribes rebalanced"))
  })

  it("edits the tribes in a dialog, and won't save two with the same name", async () => {
    showScreen()
    fireEvent.click(await screen.findByRole("button", { name: "Edit tribes" }))
    const dialog = await screen.findByRole("dialog")
    fireEvent.change(within(dialog).getByLabelText("Name of tribe 2"), { target: { value: "lions" } })
    expect(within(dialog).getByText("Two tribes have the same name.")).toBeTruthy()
    expect((within(dialog).getByRole("button", { name: "Save tribes" }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(within(dialog).getByLabelText("Name of tribe 2"), { target: { value: "Hawks" } })
    fireEvent.click(within(dialog).getByRole("button", { name: "Save tribes" }))
    await waitFor(() =>
      expect(fake.rpcOk).toHaveBeenCalledWith(
        "save_tribes",
        expect.objectContaining({
          camp: "MYF",
          tribes: [
            { id: "t1", name: "Lions", colour: "#dc2626" },
            { id: "t2", name: "Hawks", colour: "#2563eb" },
          ],
        })
      )
    )
  })

  it("keeps Rebalance and Edit from someone who can't manage tribes", async () => {
    fake.permissions = new Set(["view-records"])
    showScreen()
    await screen.findByRole("button", { name: "Lions: 5 campers" })
    expect(screen.queryByRole("button", { name: "Rebalance now" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Edit tribes" })).toBeNull()
  })

  it("asks an admin to create the tribes of a camp that has none, and tells anyone else to ask", async () => {
    showScreen()
    await openTab(campRecord("MYA").label)
    expect(await screen.findByText("Create the tribes of MYA")).toBeTruthy()
    cleanup()
    fake.permissions = new Set(["view-records"])
    showScreen()
    await openTab(campRecord("MYA").label)
    expect(await screen.findByText(/MYA has no tribes yet/)).toBeTruthy()
  })

  describe("removing a tribe on camp day", () => {
    const threeTribes = threeTribesForTests
    const openRemoveDialogFor = async (name: string) => {
      fireEvent.click(await screen.findByRole("button", { name: "Edit tribes" }))
      fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: `Remove ${name}` }))
      return screen.findByRole("dialog")
    }

    it("won't let a camp go below two tribes", async () => {
      showScreen()
      fireEvent.click(await screen.findByRole("button", { name: "Edit tribes" }))
      const dialog = await screen.findByRole("dialog")
      expect((within(dialog).getByRole("button", { name: "Remove Lions" }) as HTMLButtonElement).disabled).toBe(true)
    })

    it("warns how many campers move and who needs a new tag, and removes nothing until confirmed", async () => {
      myfTribes = threeTribes
      showScreen()
      const dialog = await openRemoveDialogFor("Lions")
      await within(dialog).findByText(/1 camper has already arrived and holds a Lions tag/)
      expect(within(dialog).getByText(/5 campers are in Lions/)).toBeTruthy()
      expect(callsTo("remove_tribe")).toEqual([{ tribe: "t1", apply: false }])
    })

    it("removes the tribe on confirm and shows who must swap their tag, until it is dismissed", async () => {
      myfTribes = threeTribes
      showScreen()
      const dialog = await openRemoveDialogFor("Lions")
      await within(dialog).findByText(/already arrived/)
      fireEvent.click(within(dialog).getByRole("button", { name: "Remove Lions" }))
      await waitFor(() => expect(callsTo("remove_tribe")).toContainEqual({ tribe: "t1", apply: true }))
      const note = await screen.findByRole("region", { name: "Lions was removed" })
      expect(within(note).getByText("Amani Otieno")).toBeTruthy()
      expect(within(note).queryByText("Zawadi Mwangi")).toBeNull()
      fake.rpcOk.mockImplementation(async () => {
        myfRemovals = []
        return { ok: true }
      })
      fireEvent.click(within(note).getByRole("button", { name: /Dismiss the note about Lions/ }))
      await waitFor(() => expect(fake.rpcOk).toHaveBeenCalledWith("dismiss_tribe_removal", { removal: "r1" }))
      await waitFor(() => expect(screen.queryByRole("region", { name: "Lions was removed" })).toBeNull())
    })

    it("says so, and offers no removal, when the preview can't be worked out", async () => {
      myfTribes = threeTribes
      fake.rpcCall.mockImplementation(async (name: string, args: Record<string, unknown> = {}) =>
        name === "remove_tribe" ? { data: null, error: { message: "network" } } : fakeDatabase(name, args)
      )
      showScreen()
      const dialog = await openRemoveDialogFor("Lions")
      await within(dialog).findByText(/Couldn't check what would happen/)
      expect((within(dialog).getByRole("button", { name: "Remove Lions" }) as HTMLButtonElement).disabled).toBe(true)
    })

    it("keeps the dialog open and shows the server's reason when the removal is refused", async () => {
      myfTribes = threeTribes
      fake.rpcCall.mockImplementation(async (name: string, args: Record<string, unknown> = {}) =>
        name === "remove_tribe" && args.apply
          ? { data: { ok: false, reason: "invalid", message: "MYF needs at least 2 tribes." }, error: null }
          : fakeDatabase(name, args)
      )
      showScreen()
      const dialog = await openRemoveDialogFor("Lions")
      await within(dialog).findByText(/already arrived/)
      fireEvent.click(within(dialog).getByRole("button", { name: "Remove Lions" }))
      await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("MYF needs at least 2 tribes."))
      expect(screen.getByRole("dialog")).toBeTruthy()
      expect(screen.queryByRole("region", { name: "Lions was removed" })).toBeNull()
    })

    it("shows the server's reason, and keeps the note, when Undo is refused", async () => {
      myfTribes = threeTribes
      myfRemovals = [{ id: "r1", removed: "Lions", removedColour: "#dc2626", moved: 5, swaps: [] }]
      fake.rpcCall.mockImplementation(async (name: string, args: Record<string, unknown> = {}) =>
        name === "undo_tribe_removal"
          ? { data: { ok: false, reason: "conflict", message: "A tribe called Lions exists now. Rename it first, then undo." }, error: null }
          : fakeDatabase(name, args)
      )
      showScreen()
      fireEvent.click(within(await screen.findByRole("region", { name: "Lions was removed" })).getByRole("button", { name: "Undo" }))
      await waitFor(() => expect(fake.toast.error).toHaveBeenCalledWith("A tribe called Lions exists now. Rename it first, then undo."))
      expect(screen.getByRole("region", { name: "Lions was removed" })).toBeTruthy()
    })

    it("brings the tribe back with Undo, and says which campers need their old tag", async () => {
      myfTribes = threeTribes
      showScreen()
      const dialog = await openRemoveDialogFor("Lions")
      await within(dialog).findByText(/already arrived/)
      fireEvent.click(within(dialog).getByRole("button", { name: "Remove Lions" }))
      fireEvent.click(within(await screen.findByRole("region", { name: "Lions was removed" })).getByRole("button", { name: "Undo" }))
      await waitFor(() => expect(callsTo("undo_tribe_removal")).toEqual([{ removal: "r1" }]))
      await waitFor(() => expect(screen.queryByRole("region", { name: "Lions was removed" })).toBeNull())
      expect(fake.toast.success).toHaveBeenCalledWith("Lions is back.", {
        description: expect.stringContaining("1 camper who has arrived should get the Lions tag back."),
      })
    })

    it("shows the note to someone who can only look, without Undo or Dismiss", async () => {
      myfTribes = threeTribes
      myfRemovals = [{ id: "r1", removed: "Lions", removedColour: "#dc2626", moved: 5, swaps: [] }]
      fake.permissions = new Set(["view-records"])
      showScreen()
      const note = await screen.findByRole("region", { name: "Lions was removed" })
      expect(within(note).getByText(/Nobody had arrived yet/)).toBeTruthy()
      expect(within(note).queryByRole("button")).toBeNull()
    })

    it("lists only campers of the chosen gender, and everyone again on All genders", async () => {
      currentEditionIds.splice(0, currentEditionIds.length, "e1")
      campers.splice(
        0,
        campers.length,
        makeCamper({ id: "c1", firstName: "Amani", gender: "Female" }),
        makeCamper({ id: "c2", firstName: "Baraka", gender: "Male" }),
        makeCamper({ id: "c3", firstName: "Chebet", gender: "Female" })
      )
      showScreen()
      const genderFilter = await screen.findByRole("combobox", { name: "Gender" })
      const genderCells = () => [...document.querySelectorAll("tbody tr")].map((row) => row.querySelectorAll("td")[1]?.textContent).filter(Boolean)

      await chooseFromSelect(genderFilter, "Female")
      expect(genderCells()).toEqual(["Female", "Female"])

      await chooseFromSelect(genderFilter, "All genders")
      expect(genderCells()).toHaveLength(3)
    })

    it("shows everyone again when the tribe the list was filtered to is removed", async () => {
      myfTribes = threeTribes
      showScreen()
      fireEvent.click(await screen.findByRole("button", { name: "Lions: 5 campers" }))
      const dialog = await openRemoveDialogFor("Lions")
      await within(dialog).findByText(/already arrived/)
      fireEvent.click(within(dialog).getByRole("button", { name: "Remove Lions" }))
      await screen.findByRole("region", { name: "Lions was removed" })
      expect(screen.getByRole("combobox", { name: "Tribe" }).textContent).toContain("All tribes")
    })
  })

  it("lists the camp tabs as MYF then MYA even when the database answers MYA first", async () => {
    fake.rpcCall.mockImplementation(async (name: string, args: Record<string, unknown> = {}) => {
      if (name !== "tribes_state") return fakeDatabase(name, args)
      return { data: { ok: true, editionId: "e1", camps: [campState("MYA", []), campState("MYF", myfTribes)] }, error: null }
    })
    showScreen()
    await screen.findByRole("tab", { name: /MYF/ })
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent?.slice(0, 3))).toEqual(["MYF", "MYA"])
    expect(screen.getByRole("tab", { name: /MYF/ }).getAttribute("aria-selected")).toBe("true")
  })

  it("asks twice before renaming a tribe whose campers already hold its tag", async () => {
    myfTribes = [{ ...standing("t1", "Lions", "#dc2626", 3, 2), arrived: 4 }, standing("t2", "Eagles", "#2563eb", 2, 3)]
    showScreen()
    fireEvent.click(await screen.findByRole("button", { name: "Edit tribes" }))
    const dialog = await screen.findByRole("dialog")
    fireEvent.change(within(dialog).getByLabelText("Name of tribe 1"), { target: { value: "Lion Cubs" } })
    expect(within(dialog).getByText(/4 campers have already been handed a Lions tag/)).toBeTruthy()
    fireEvent.click(within(dialog).getByRole("button", { name: "Save tribes" }))
    expect(fake.rpcOk).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole("button", { name: "Save anyway" }))
    await waitFor(() => expect(fake.rpcOk).toHaveBeenCalledWith("save_tribes", expect.anything()))
  })
})
