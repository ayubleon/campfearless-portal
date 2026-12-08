// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { checkEvery, minGapBetweenDownloads } from "@/lib/live-refresh"

// How the Reports screens keep themselves up to date: the records are read again by themselves when the database says they changed, but not more
// often than the minimum gap (every read is counted by the database plan), and not while nobody is looking. The database is a fake that counts calls.
const fake = vi.hoisted(() => ({ hydrateFromServer: vi.fn(), loadRosterVersion: vi.fn() }))

vi.mock("@/lib/supabase", () => ({ supabase: {}, liveMode: true }))
vi.mock("@/lib/hydrate", () => ({ hydrateFromServer: fake.hydrateFromServer }))
vi.mock("@/lib/roster-live", () => ({ loadRosterVersion: fake.loadRosterVersion }))

import { useLiveReports } from "@/lib/use-live-reports"

const onRefreshed = vi.fn()
const showTab = (state: "visible" | "hidden") => Object.defineProperty(document, "visibilityState", { value: state, configurable: true })
const wait = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })

async function openReports() {
  const view = renderHook(() => useLiveReports(onRefreshed))
  await wait(0)
  return view
}

beforeEach(() => {
  vi.useFakeTimers()
  showTab("visible")
  onRefreshed.mockReset()
  fake.hydrateFromServer.mockReset().mockResolvedValue(undefined)
  fake.loadRosterVersion.mockReset().mockResolvedValue("1")
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe("keeping the reports up to date by themselves", () => {
  it("reads the records again, and tells the screen, once the database says they changed", async () => {
    await openReports()
    fake.loadRosterVersion.mockResolvedValue("2")

    await wait(minGapBetweenDownloads)

    expect(fake.hydrateFromServer).toHaveBeenCalledWith(["records"], { fresh: true })
    expect(onRefreshed).toHaveBeenCalledTimes(1)
  })

  it("reads nothing when the data has not changed", async () => {
    await openReports()

    await wait(minGapBetweenDownloads * 3)

    expect(fake.hydrateFromServer).not.toHaveBeenCalled()
  })

  it("holds a change back until the minimum gap since the last read has passed", async () => {
    await openReports()
    fake.loadRosterVersion.mockResolvedValue("2")

    await wait(checkEvery)
    expect(fake.hydrateFromServer).not.toHaveBeenCalled()

    await wait(minGapBetweenDownloads - checkEvery)
    expect(fake.hydrateFromServer).toHaveBeenCalledTimes(1)
  })

  it("does not ask while the tab is hidden, and catches up when it is shown again", async () => {
    await openReports()
    fake.loadRosterVersion.mockResolvedValue("2")
    showTab("hidden")
    await wait(minGapBetweenDownloads * 2)
    expect(fake.hydrateFromServer).not.toHaveBeenCalled()

    showTab("visible")
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"))
    })
    await wait(0)

    expect(fake.hydrateFromServer).toHaveBeenCalledTimes(1)
  })

  it("lets the Refresh button read at once, and does not read the same data again at the next check", async () => {
    const { result } = await openReports()
    fake.loadRosterVersion.mockResolvedValue("2")

    await act(async () => {
      await result.current.refreshNow()
    })
    expect(fake.hydrateFromServer).toHaveBeenCalledTimes(1)

    await wait(minGapBetweenDownloads * 2)
    expect(fake.hydrateFromServer).toHaveBeenCalledTimes(1)
  })

  it("passes on a failed read to the Refresh button, and keeps trying quietly in between", async () => {
    const { result } = await openReports()
    fake.hydrateFromServer.mockRejectedValueOnce(new Error("Failed to fetch"))

    await expect(result.current.refreshNow()).rejects.toThrow("Failed to fetch")

    fake.loadRosterVersion.mockResolvedValue("2")
    fake.hydrateFromServer.mockRejectedValueOnce(new Error("Failed to fetch"))
    await wait(minGapBetweenDownloads)
    await wait(minGapBetweenDownloads)
    expect(fake.hydrateFromServer.mock.calls.length).toBeGreaterThan(1)
  })

  it("stops asking once the reports have been closed", async () => {
    const { unmount } = await openReports()
    unmount()
    fake.loadRosterVersion.mockResolvedValue("2")

    await wait(minGapBetweenDownloads * 2)

    expect(fake.hydrateFromServer).not.toHaveBeenCalled()
  })
})
