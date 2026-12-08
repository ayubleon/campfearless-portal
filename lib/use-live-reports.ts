import * as React from "react"
import { hydrateFromServer } from "@/lib/hydrate"
import { checkEvery, isIdle, shouldDownload } from "@/lib/live-refresh"
import { loadRosterVersion } from "@/lib/roster-live"
import { liveMode } from "@/lib/supabase"

// Keeps the Reports screens up to date without anyone pressing Refresh, the way the dashboard does (lib/live-refresh.ts): every 30 seconds it asks
// the database only "what version is the data at?", and reads the records again when that changed (never more often than the minimum gap between
// downloads, because every download is counted by the database plan). It does not ask while the tab is hidden or nobody has touched the page for
// a few minutes, and picks up again the moment someone comes back. `onRefreshed` runs after every read, so the reports rebuild their rows.
export function useLiveReports(onRefreshed: () => void) {
  const lastVersion = React.useRef<string | null>(null)
  const lastDownloadAt = React.useRef(0)
  const lastActivityAt = React.useRef(0)
  const checking = React.useRef(false)

  // Reads the records again and remembers the version they were read at. The version is asked for first, so a change made while the records
  // are coming down is seen by the next check and not missed. The Refresh button ignores the gap and the person's own errors are shown by the screen.
  const refreshNow = React.useCallback(
    async (knownVersion?: string | null) => {
      const version = knownVersion !== undefined ? knownVersion : liveMode ? await loadRosterVersion() : null
      if (liveMode) await hydrateFromServer(["records"], { fresh: true })
      lastVersion.current = version
      lastDownloadAt.current = Date.now()
      onRefreshed()
    },
    [onRefreshed]
  )

  const check = React.useCallback(async () => {
    if (checking.current || document.visibilityState !== "visible" || isIdle(lastActivityAt.current, Date.now())) return
    checking.current = true
    try {
      const version = await loadRosterVersion()
      if (shouldDownload({ version, lastVersion: lastVersion.current, sinceLastDownload: Date.now() - lastDownloadAt.current })) await refreshNow(version)
    } catch {
      // A failed check is simply tried again at the next one; the Refresh button is what tells the person when reading the records fails.
    } finally {
      checking.current = false
    }
  }, [refreshNow])

  React.useEffect(() => {
    if (!liveMode) return
    lastDownloadAt.current = Date.now()
    lastActivityAt.current = Date.now()
    // The records on screen were read when the screen opened, so what the database says now is the version to compare later changes against.
    void loadRosterVersion().then((version) => {
      lastVersion.current ??= version
    })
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

  return { refreshNow }
}
