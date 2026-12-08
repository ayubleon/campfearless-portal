// The System health page's checks, worked out from facts the server collected (app/api/health/route.ts). Kept free of any network or screen
// code so every rule here can be tested on its own: what counts as working, what as a problem, and what to tell a Super admin to do about it.
export type HealthStatus = "ok" | "warning" | "problem" | "unknown"
// "automated" checks are made by the portal every time; "manual" ones can't be seen from here, so the page asks a person to verify them.
export type HealthCheck = { id: string; title: string; kind: "automated" | "manual"; status: HealthStatus; detail: string; action?: string }
export type HealthReport = { checkedAt: string; overall: Exclude<HealthStatus, "unknown">; checks: HealthCheck[] }

// The yes/no answers the registration site gives about its own settings (apps/welcome/app/api/health/route.ts). `null` when it could not be asked.
export type PublicSiteSettings = { siteKey?: boolean; turnstileSecret?: boolean; turnstileSiteKey?: boolean }

export type HealthInputs = {
  checkedAt: string
  // site_key_status() from the database, asked as the signed-in Super admin: whether the database insists on the site's handshake.
  database: { siteKeyEnabled: boolean; siteKeySetAt: string | null }
  publicSite: { reachable: boolean; settings: PublicSiteSettings | null; pages: { label: string; status: number | null }[] }
  portal: { turnstileSiteKey: boolean; serviceKey: boolean }
  // The backup bucket (Cloudflare R2): whether this Worker has it, when the newest automatic weekly backup was saved, and when the newest backup of
  // any kind (weekly, or one a Super admin took) was saved. Each is null when there is none yet.
  backups: { bucketAttached: boolean; newestAutomaticAt: string | null; newestAt: string | null }
  // The date the last camp ends ("YYYY-MM-DD", lib/camp-end-date.ts), or null while any running camp has no end date.
  camps: { lastEndDate: string | null }
}

const settingNames: Record<keyof PublicSiteSettings, string> = {
  siteKey: "SITE_KEY",
  turnstileSecret: "TURNSTILE_SECRET_KEY",
  turnstileSiteKey: "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
}
const pageIsUp = (status: number | null) => status === 200

const missingPublicSettings = (settings: PublicSiteSettings, wanted: (keyof PublicSiteSettings)[]) =>
  wanted.filter((key) => settings[key] !== true).map((key) => settingNames[key])

const databaseCheck = (): HealthCheck => ({
  id: "database",
  kind: "automated",
  title: "Database",
  status: "ok",
  detail: "Connected. Staff sign-in and all records are working.",
})

function handshakeCheck({ database, publicSite }: HealthInputs): HealthCheck {
  const title = "Registration handshake"
  const sentByTheSite = publicSite.settings?.siteKey === true
  if (!database.siteKeyEnabled) {
    return {
      id: "handshake",
      kind: "automated",
      title,
      status: "warning",
      detail: "Switched off in the database. Registration still works, but bot protection could be skipped by someone calling the database directly.",
      action: "Switch it on following the site key steps in supabase/README.md.",
    }
  }
  if (publicSite.settings === null)
    return {
      id: "handshake",
      kind: "automated",
      title,
      status: "unknown",
      detail: "On in the database. Whether the registration site sends it could not be checked because the site did not answer.",
    }
  if (!sentByTheSite) {
    return {
      id: "handshake",
      kind: "automated",
      title,
      status: "problem",
      detail: "On in the database, but the registration site has no SITE_KEY. Every registration is being refused right now.",
      action: "Add SITE_KEY as a secret on the registration site in Cloudflare, then rebuild it.",
    }
  }
  return {
    id: "handshake",
    kind: "automated",
    title,
    status: "ok",
    detail: "Active. Only requests from the official registration site are accepted.",
  }
}

function registrationSiteCheck({ publicSite }: HealthInputs): HealthCheck {
  const title = "Registration website"
  if (!publicSite.reachable) {
    return {
      id: "registration-site",
      kind: "automated",
      title,
      status: "problem",
      detail: "The registration site did not answer. Campers cannot register.",
      action: "Check the registration Worker in Cloudflare (Workers and Pages) and its latest build.",
    }
  }
  const down = publicSite.pages.filter((page) => !pageIsUp(page.status))
  if (down.length > 0) {
    return {
      id: "registration-site",
      kind: "automated",
      title,
      status: "problem",
      detail: `These pages are not loading: ${down.map((page) => `${page.label} (${page.status ?? "no answer"})`).join(", ")}.`,
      action: "Check the registration Worker's latest build in Cloudflare.",
    }
  }
  return {
    id: "registration-site",
    kind: "automated",
    title,
    status: "ok",
    detail: `Online. ${publicSite.pages.map((page) => page.label).join(", ")} pages are loading.`,
  }
}

function robotCheckCheck({ publicSite }: HealthInputs): HealthCheck {
  const title = "Registration bot protection"
  const settings = publicSite.settings
  if (settings === null)
    return { id: "robot-check", kind: "automated", title, status: "unknown", detail: "Could not be checked because the registration site did not answer." }
  const missing = missingPublicSettings(settings, ["turnstileSecret", "turnstileSiteKey"])
  if (missing.length > 0) {
    return {
      id: "robot-check",
      kind: "automated",
      title,
      status: "problem",
      detail: `Missing on the registration site: ${missing.join(", ")}. Registration and poster lookups are refused until it is fixed.`,
      action: "Set it in the registration Worker's settings in Cloudflare. A NEXT_PUBLIC_ setting needs a rebuild.",
    }
  }
  return { id: "robot-check", kind: "automated", title, status: "ok", detail: "Bot protection is active on the registration site." }
}

function portalSettingsCheck({ portal }: HealthInputs): HealthCheck {
  const title = "Portal settings"
  const missing = [
    ...(portal.turnstileSiteKey ? [] : ["NEXT_PUBLIC_TURNSTILE_SITE_KEY (bot protection on sign-in)"]),
    ...(portal.serviceKey ? [] : ["SUPABASE_SERVICE_ROLE_KEY (sending invites)"]),
  ]
  if (missing.length > 0) {
    return {
      id: "portal-settings",
      kind: "automated",
      title,
      status: "problem",
      detail: `Missing on the portal: ${missing.join(" and ")}.`,
      action: "Set it in the portal Worker's settings in Cloudflare. A NEXT_PUBLIC_ setting needs a rebuild.",
    }
  }
  return { id: "portal-settings", kind: "automated", title, status: "ok", detail: "Sign-in bot protection and the invite service are both set up." }
}

// Nothing in the code can see whether email is delivered; saying so is better than showing a green tick that means nothing.
const emailCheck = (): HealthCheck => ({
  id: "email",
  kind: "manual",
  title: "Invite and reset emails",
  status: "unknown",
  detail: "Not monitored automatically; email delivery is handled externally via Supabase and Resend.",
  action:
    "After changing Resend, your sending domain, or Supabase email settings, send yourself a test invite and password reset email to make sure they go through.",
})

// The job runs every Sunday, so a missed one shows after a day or so; a second missed week is a real problem.
const backupOverdueDays = 8
const backupMissingDays = 15
const dayMs = 24 * 60 * 60 * 1000

// Camp dates have no time of day, and a camp is over once its last day has finished in Kenya.
const kenyaTimeZone = "Africa/Nairobi"
const kenyaOffset = "+03:00"
const dayEndsAt = (date: string) => new Date(`${date}T23:59:59${kenyaOffset}`).getTime()
const dateInKenya = (moment: Date) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: kenyaTimeZone, day: "numeric", month: "long", year: "numeric" }).format(moment)
// The all-is-well line is read at a glance, so it uses short months ("4 Dec 2026", and "3 Dec" for the end date beside it).
const shortDateInKenya = (moment: Date, withYear = true) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: kenyaTimeZone, day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) }).format(moment)

// After the last camp ends nothing new is written, and the paid plan the weekly backup needs may be cancelled, so "the last weekly backup is old" stops
// being a fault. What matters then is whether the newest backup, of any kind, was taken after the camp ended: then it holds everything.
function campOverBackupCheck({ backups, camps, checkedAt }: HealthInputs): HealthCheck | null {
  if (camps.lastEndDate === null || new Date(checkedAt).getTime() <= dayEndsAt(camps.lastEndDate)) return null
  const title = "Backup after camp"
  const campEnd = new Date(`${camps.lastEndDate}T12:00:00${kenyaOffset}`)
  const endedOn = dateInKenya(campEnd)
  const action = "On this page, in the Backups card, press Back up now, then keep a downloaded copy of the backup on your own computer."
  if (backups.newestAt === null) {
    return { id: "backup", kind: "automated", title, status: "warning", detail: `Camp ended on ${endedOn} and no backup has been saved.`, action }
  }
  const savedOn = dateInKenya(new Date(backups.newestAt))
  if (new Date(backups.newestAt).getTime() <= dayEndsAt(camps.lastEndDate)) {
    return {
      id: "backup",
      kind: "automated",
      title,
      status: "warning",
      detail: `Camp ended on ${endedOn}, but the newest backup was saved on ${savedOn}, before camp ended, so it may be missing the last days.`,
      action,
    }
  }
  return {
    id: "backup",
    kind: "automated",
    title,
    status: "ok",
    detail: `Final post-camp backup saved on ${shortDateInKenya(new Date(backups.newestAt))} (camp ended ${shortDateInKenya(campEnd, false)}). Automatic backups are no longer needed.`,
  }
}

function backupCheck(inputs: HealthInputs): HealthCheck {
  const { backups, checkedAt } = inputs
  const title = "Automatic backup"
  const fix =
    "In Cloudflare, check that the portal Worker has the camp-fearless-backups bucket attached (Settings, Bindings) and that SUPABASE_SERVICE_ROLE_KEY is set. Until then, download a backup by hand from the Backups card on this page."
  if (!backups.bucketAttached) {
    return {
      id: "backup",
      kind: "automated",
      title,
      status: "warning",
      detail: "No backup storage is attached to the portal, so no automatic backup is being made.",
      action: fix,
    }
  }
  const afterCamp = campOverBackupCheck(inputs)
  if (afterCamp) return afterCamp
  if (backups.newestAutomaticAt === null) {
    return {
      id: "backup",
      kind: "automated",
      title,
      status: "warning",
      detail: "The storage is attached, but no automatic backup has been made yet. The first one is taken on Sunday at 04:00 Kenya time.",
      action: "If it is still empty after a Sunday, the weekly job is failing: " + fix,
    }
  }
  const days = (new Date(checkedAt).getTime() - new Date(backups.newestAutomaticAt).getTime()) / dayMs
  const when = `Last saved ${Math.floor(days)} day${Math.floor(days) === 1 ? "" : "s"} ago.`
  if (days > backupMissingDays)
    return { id: "backup", kind: "automated", title, status: "problem", detail: `${when} At least two weekly backups have been missed.`, action: fix }
  if (days > backupOverdueDays)
    return { id: "backup", kind: "automated", title, status: "warning", detail: `${when} Last Sunday's backup did not happen.`, action: fix }
  return { id: "backup", kind: "automated", title, status: "ok", detail: `${when} A new one is taken every Sunday.` }
}

const rank: Record<Exclude<HealthStatus, "unknown">, number> = { ok: 0, warning: 1, problem: 2 }

export function buildHealthReport(inputs: HealthInputs): HealthReport {
  const checks = [
    databaseCheck(),
    handshakeCheck(inputs),
    registrationSiteCheck(inputs),
    robotCheckCheck(inputs),
    portalSettingsCheck(inputs),
    backupCheck(inputs),
    emailCheck(),
  ]
  const worst = checks.reduce<Exclude<HealthStatus, "unknown">>(
    (current, check) => (check.status !== "unknown" && rank[check.status] > rank[current] ? check.status : current),
    "ok"
  )
  return { checkedAt: inputs.checkedAt, overall: worst, checks }
}

export const overallHeadline: Record<HealthReport["overall"], string> = {
  ok: "All systems operational.",
  warning: "Operational, with a warning.",
  problem: "Something is broken.",
}
