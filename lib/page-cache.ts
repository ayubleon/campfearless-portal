// A short browser-side memory for the lists that rarely change (camp setup, staff, campuses), so reloading the page or reopening the portal within
// a few minutes doesn't ask the database again. It lives in sessionStorage (this tab only, gone when the tab closes) and is cleared on sign-out. A save
// always reads fresh and refills it, so you never see your own change late; only a change made by someone else can show up late (a minute for Payments and
// Discounts, five for the three setup lists).
// The portal's usual answer to "how old may what I show be?": a minute. Payments, Discounts and the dashboard's download limit use it.
export const cacheFor = 60_000
// Camp setup, Users and roles and Campuses and networks are opened rarely and change rarely, so they are kept longer. Saving one of them always reads it fresh.
export const setupCacheFor = 5 * 60_000
// Change the number when a list's answer gains a field (as Camp setup did with the paybill): copies stored under the old number are then ignored, so
// nobody keeps an old answer that lacks it until their tab closes.
const prefix = "cf-cache2:"

export type Stored = { at: number; value: unknown; version?: string | null }

export const isFresh = (stored: Stored | null, now: number, ttl = cacheFor): boolean => !!stored && now - stored.at >= 0 && now - stored.at < ttl

function read(key: string): Stored | null {
  try {
    const text = sessionStorage.getItem(prefix + key)
    return text ? (JSON.parse(text) as Stored) : null
  } catch {
    return null
  }
}

// Once the short window has passed, what was stored can still be used if the database says nothing has changed since (`version` is what the database says
// now, null when it could not say). A stored copy with no version is never reused this way.
export const sameVersion = (stored: Stored | null, version: string | null): boolean => !!stored && version !== null && stored.version === version

export type CacheOptions = {
  ttl?: number // how long the stored copy is used without asking anything (default one minute)
  version?: () => Promise<string | null> // the database's "what version is the data at?"; when given, an old copy is kept while the version is unchanged
}

function write(key: string, value: unknown, version: string | null | undefined) {
  try {
    sessionStorage.setItem(prefix + key, JSON.stringify({ at: Date.now(), value, version: version ?? null } satisfies Stored))
  } catch {
    /* storage full or blocked: just skip the cache */
  }
}

export async function cachedLoad<T>(owner: string, name: string, load: () => Promise<T>, fresh: boolean, options: CacheOptions = {}): Promise<T> {
  const key = `${owner}:${name}`
  if (!fresh) {
    const stored = read(key)
    if (stored && isFresh(stored, Date.now(), options.ttl)) return stored.value as T
    if (stored && options.version) {
      const version = await options.version()
      if (sameVersion(stored, version)) {
        write(key, stored.value, version)
        return stored.value as T
      }
    }
  }
  // The version is asked for before the download, so a change made in between shows up as a new version next time rather than being missed.
  const version = options.version ? await options.version() : null
  const value = await load()
  write(key, value, version)
  return value
}

// A write that changes what a cached list shows drops it, so the next visit reads fresh.
export function forgetCached(owner: string, name: string): void {
  try {
    sessionStorage.removeItem(`${prefix}${owner}:${name}`)
  } catch {
    /* nothing to drop */
  }
}

export function clearPageCache(): void {
  try {
    for (const key of Object.keys(sessionStorage)) if (key.startsWith(prefix)) sessionStorage.removeItem(key)
  } catch {
    /* nothing to clear */
  }
}
