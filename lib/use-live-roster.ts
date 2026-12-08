import * as React from "react"
import { toast } from "sonner"
import { ApiError } from "@/lib/api"
import { liveMode } from "@/lib/supabase"
import { checkEvery, isIdle, shouldDownload, waitBeforeDownload } from "@/lib/live-refresh"
import { loadRoster, loadRosterVersion, type LiveRoster } from "@/lib/roster-live"

// How many checks in a row fail before staff are told the numbers on screen may be out of date.
const failedChecksBeforeWarning = 3

// Downloads the roster when the dashboard opens and keeps it up to date cheaply after that (lib/live-refresh.ts): after a change made on the
// screen it downloads the roster once the minimum gap since the last download has passed (the Refresh button ignores the gap); otherwise every
// 30 seconds it asks only "what version is the data at?" and downloads when that changed (again not more often than the gap), so a check-in by
// another staff member still shows up within a minute. It does not ask while the tab is hidden or nobody has touched
// the page for five minutes, and picks up again the moment someone comes back. A failed check is retried; after three in a row a message says
// the numbers may be out of date.
export function useLiveRoster() {
  const [live, setLive] = React.useState<LiveRoster | null>(null)
  const [failed, setFailed] = React.useState(false)
  const lastVersion = React.useRef<string | null>(null)
  const lastDownloadAt = React.useRef(0)
  const lastActivityAt = React.useRef(0)
  const checking = React.useRef(false)
  // Refreshing fails quietly the first times (a weak connection comes back by itself), but a person looking at old numbers must be told once it keeps failing.
  const failedChecks = React.useRef(0)
  const staleToast = "dashboard-refresh-failed"
  const refreshFailed = React.useCallback(() => {
    toast.error("Failed to refresh the dashboard. Something went wrong on our end. Please try again.", { id: staleToast })
  }, [])
  const refreshWorked = React.useCallback(() => {
    failedChecks.current = 0
    toast.dismiss(staleToast)
  }, [])

  // Downloads the roster and remembers the version it was read at. The version is asked for first, so a change made while the roster is coming down is
  // seen by the next check and not missed.
  const pull = React.useCallback(async (knownVersion?: string | null) => {
    const version = knownVersion !== undefined ? knownVersion : await loadRosterVersion()
    const roster = await loadRoster()
    lastVersion.current = version
    lastDownloadAt.current = Date.now()
    setLive(roster)
  }, [])
  React.useEffect(() => {
    if (!liveMode) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the roster is downloaded from the server when the dashboard opens
    pull().catch((error) => {
      setFailed(true)
      toast.error(error instanceof ApiError ? error.message : "Failed to load the dashboard. Something went wrong on our end. Please try again.")
    })
  }, [pull])

  const refresh = React.useCallback(async () => {
    try {
      await pull()
      refreshWorked()
    } catch {
      refreshFailed()
    }
  }, [pull, refreshWorked, refreshFailed])
  // After the person's own change (a check-in, an undo...) the row already shows the new state; the charts follow with the next download. It runs
  // at once when the last one was long enough ago, otherwise at the end of the gap, and changes made while it waits share that one download.
  const scheduledRefresh = React.useRef<number | null>(null)
  const refreshSoon = React.useCallback(() => {
    if (scheduledRefresh.current !== null) return
    scheduledRefresh.current = window.setTimeout(
      () => {
        scheduledRefresh.current = null
        void refresh()
      },
      waitBeforeDownload(Date.now() - lastDownloadAt.current)
    )
  }, [refresh])
  React.useEffect(
    () => () => {
      if (scheduledRefresh.current !== null) window.clearTimeout(scheduledRefresh.current)
    },
    []
  )
  const check = React.useCallback(async () => {
    if (checking.current || document.visibilityState !== "visible" || isIdle(lastActivityAt.current, Date.now())) return
    checking.current = true
    try {
      const version = await loadRosterVersion()
      if (shouldDownload({ version, lastVersion: lastVersion.current, sinceLastDownload: Date.now() - lastDownloadAt.current })) await pull(version)
      refreshWorked()
    } catch {
      failedChecks.current += 1
      if (failedChecks.current === failedChecksBeforeWarning) refreshFailed()
    } finally {
      checking.current = false
    }
  }, [pull, refreshWorked, refreshFailed])
  React.useEffect(() => {
    if (!liveMode) return
    lastActivityAt.current = Date.now()
    const timer = window.setInterval(() => void check(), checkEvery)
    // Any click, key press, scroll or touch counts as the person being here; the first one after being idle checks straight away.
    const active = () => {
      const wasIdle = isIdle(lastActivityAt.current, Date.now())
      lastActivityAt.current = Date.now()
      if (wasIdle) void check()
    }
    const visible = () => {
      if (document.visibilityState === "visible") {
        lastActivityAt.current = Date.now()
        void check()
      }
    }
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const
    events.forEach((name) => window.addEventListener(name, active, { passive: true }))
    document.addEventListener("visibilitychange", visible)
    return () => {
      window.clearInterval(timer)
      events.forEach((name) => window.removeEventListener(name, active))
      document.removeEventListener("visibilitychange", visible)
    }
  }, [check])

  return { live, failed, refresh, refreshSoon }
}
