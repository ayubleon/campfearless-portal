// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { minGapBetweenDownloads } from "@/lib/live-refresh"

// How often the dashboard downloads the whole roster after staff make changes. The database plan counts every download, so a burst of check-ins
// must not turn into a burst of downloads. The roster loaders are fakes that count calls.
const fake = vi.hoisted(() => ({ loadRoster: vi.fn(), loadRosterVersion: vi.fn() }))

vi.mock("@/lib/supabase", () => ({ supabase: {}, liveMode: true }))
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), dismiss: vi.fn() }) }))
vi.mock("@/lib/roster-live", () => fake)

import { useLiveRoster } from "@/lib/use-live-roster"

beforeEach(() => {
  vi.useFakeTimers()
  fake.loadRoster.mockReset().mockResolvedValue({ campers: [], facilitators: [] })
  fake.loadRosterVersion.mockReset().mockResolvedValue("1")
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

async function openDashboard() {
  const view = renderHook(() => useLiveRoster())
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0)
  })
  expect(fake.loadRoster).toHaveBeenCalledTimes(1)
  return view
}

describe("downloading the roster after staff's own changes", () => {
  it("shares one download between a burst of changes, made once the minimum gap has passed", async () => {
    const { result } = await openDashboard()

    act(() => {
      result.current.refreshSoon()
      result.current.refreshSoon()
      result.current.refreshSoon()
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(minGapBetweenDownloads - 1)
    })
    expect(fake.loadRoster).toHaveBeenCalledTimes(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })
    expect(fake.loadRoster).toHaveBeenCalledTimes(2)
  })

  it("downloads straight away when the last download was long ago", async () => {
    const { result } = await openDashboard()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(minGapBetweenDownloads * 2)
    })
    const downloadsBefore = fake.loadRoster.mock.calls.length

    act(() => {
      result.current.refreshSoon()
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })

    expect(fake.loadRoster).toHaveBeenCalledTimes(downloadsBefore + 1)
  })

  it("lets the Refresh button download at once, without waiting for the gap", async () => {
    const { result } = await openDashboard()

    await act(async () => {
      await result.current.refresh()
    })

    expect(fake.loadRoster).toHaveBeenCalledTimes(2)
  })

  it("does not download after the dashboard has been closed", async () => {
    const { result, unmount } = await openDashboard()
    act(() => {
      result.current.refreshSoon()
    })

    unmount()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(minGapBetweenDownloads)
    })

    expect(fake.loadRoster).toHaveBeenCalledTimes(1)
  })
})

describe("downloading after another person's change", () => {
  it("waits for the minimum gap before downloading a changed version", async () => {
    await openDashboard()
    fake.loadRosterVersion.mockResolvedValue("2")

    await act(async () => {
      await vi.advanceTimersByTimeAsync(minGapBetweenDownloads - 1)
    })
    expect(fake.loadRoster).toHaveBeenCalledTimes(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(minGapBetweenDownloads)
    })
    expect(fake.loadRoster).toHaveBeenCalledTimes(2)
  })
})
