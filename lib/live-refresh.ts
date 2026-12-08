import { cacheFor } from "@/lib/page-cache"

// How the dashboard keeps itself up to date without downloading the whole roster all the time.
//
// Every few seconds it asks the database one tiny question, "what version is the data at?" (roster_version, a few bytes). Only when the answer
// has changed since the last download does it fetch the roster. When nobody has touched the page for a while it stops asking; it picks up again the
// moment someone comes back. If the database has no roster_version yet (an older database), it falls back to a full download every minute.
export const checkEvery = 30_000 // how often the version is asked for
export const idleAfter = 3 * 60_000 // stop asking after this long without a click, key press or scroll
export const fallbackEvery = cacheFor // a full download this often when there is no version to compare
// The roster is large (over a megabyte for 2,000 campers) and the database plan counts every download. On a busy check-in day the data changes
// every few seconds, so without a limit each open dashboard would download it all the time. Changes seen in between wait for the next download.
export const minGapBetweenDownloads = cacheFor

// Has the person been away from the page for long enough to stop checking?
export const isIdle = (lastActivityAt: number, now: number, limit = idleAfter) => now - lastActivityAt >= limit

// Should the roster be downloaded now? `version` is what the database says; null means it could not say (no roster_version, or an error).
// A changed version that arrives too soon after the last download is not lost: it stays different from `lastVersion`, so a later check picks it up.
export function shouldDownload({
  version,
  lastVersion,
  sinceLastDownload,
}: {
  version: string | null
  lastVersion: string | null
  sinceLastDownload: number
}): boolean {
  if (version === null) return sinceLastDownload >= fallbackEvery
  if (lastVersion === null) return true
  return version !== lastVersion && sinceLastDownload >= minGapBetweenDownloads
}

// How long to wait before downloading the roster after the person's own change: nothing if the last download was long enough ago, otherwise
// the rest of the gap. Several changes made inside that wait share one download.
export const waitBeforeDownload = (sinceLastDownload: number) => Math.max(0, minGapBetweenDownloads - sinceLastDownload)
