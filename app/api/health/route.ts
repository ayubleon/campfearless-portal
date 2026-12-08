import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

import type { HealthInputs, PublicSiteSettings } from "@/lib/health-report"
import type { StoredBackup } from "@/lib/backup-storage"
import { backupBucket } from "@/lib/backup-bucket"
import { lastCampEndDate, type CampDates } from "@/lib/camp-end-date"
import { manualFolder, newestBackup, weeklyFolder } from "@/lib/backup-storage"
import { buildHealthReport } from "@/lib/health-report"
import { publicSite } from "@/lib/public-site"

// The System health page's checks. Only a signed-in Super admin gets an answer: the database's own site_key_status() (Super admin only) is what
// decides, so this route never has to guess who is allowed. It then asks the registration site about itself, as seen from the server
// (the browser could not: that site does not allow other websites to read it), and reports what this portal has set up.
const reply = (message: string, status: number) => NextResponse.json({ ok: false, message }, { status, headers: { "Cache-Control": "no-store" } })

// How long to wait for the registration site before calling it down. A visitor's page load takes far less; slower than this is a problem in itself.
const publicSiteTimeoutMs = 8_000
const registrationPages = [
  { label: "MYF", path: "/register/myf" },
  { label: "MYA", path: "/register/mya" },
  { label: "Facilitator", path: "/register/facilitator" },
]

async function statusOf(url: string): Promise<number | null> {
  try {
    return (await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(publicSiteTimeoutMs) })).status
  } catch {
    return null
  }
}

// The registration site answers 503 when a setting is missing, still with its yes/no list, so the list is read whatever the status was.
async function publicSettingsOf(origin: string): Promise<PublicSiteSettings | null> {
  try {
    const response = await fetch(`${origin}/api/health`, { cache: "no-store", signal: AbortSignal.timeout(publicSiteTimeoutMs) })
    const answer = (await response.json()) as Record<string, unknown>
    return { siteKey: answer.siteKey === true, turnstileSecret: answer.turnstileSecret === true, turnstileSiteKey: answer.turnstileSiteKey === true }
  } catch {
    return null
  }
}

const latestOf = (backups: (StoredBackup | null)[]): string | null =>
  backups
    .reduce<StoredBackup | null>((newest, current) => (current !== null && (newest === null || current.uploaded > newest.uploaded) ? current : newest), null)
    ?.uploaded.toISOString() ?? null

// When the newest automatic backup, and the newest backup of any kind, were saved. A bucket that cannot be read counts as having none, which the page then shows as a warning.
async function backupsSeen(): Promise<HealthInputs["backups"]> {
  const bucket = backupBucket()
  if (!bucket) return { bucketAttached: false, newestAutomaticAt: null, newestAt: null }
  try {
    const [weekly, manual] = await Promise.all([newestBackup(bucket, weeklyFolder), newestBackup(bucket, manualFolder)])
    return { bucketAttached: true, newestAutomaticAt: latestOf([weekly]), newestAt: latestOf([weekly, manual]) }
  } catch (failure) {
    console.error("Reading the backup bucket failed:", failure instanceof Error ? failure.message : failure)
    return { bucketAttached: true, newestAutomaticAt: null, newestAt: null }
  }
}

// The date the last camp ends, read as the signed-in Super admin. When it cannot be read the page simply keeps its normal weekly-backup rule.
async function lastCampEndSeen(caller: SupabaseClient): Promise<string | null> {
  const { data, error } = await caller.rpc("camp_setup_state")
  if (error) {
    console.error("camp_setup_state failed:", error.message)
    return null
  }
  const camps = (data as { camps?: unknown } | null)?.camps
  return Array.isArray(camps) ? lastCampEndDate(camps as CampDates[]) : null
}

export async function GET(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anon) return reply("Supabase isn't connected.", 501)
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "")
  if (!token) return reply("Sign in again to see system health.", 401)

  const caller = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } })
  const { data, error } = await caller.rpc("site_key_status")
  if (error) {
    console.error("site_key_status failed:", error.message)
    return reply("The database could not be reached, so the checks could not run.", 503)
  }
  const status = data as { ok?: boolean; enabled?: boolean; setAt?: string | null } | null
  if (!status?.ok) return reply("Only a Super admin can see system health.", 403)

  const origin = `https://${publicSite}`
  const [settings, backups, lastEndDate, ...pages] = await Promise.all([
    publicSettingsOf(origin),
    backupsSeen(),
    lastCampEndSeen(caller),
    ...registrationPages.map((page) => statusOf(`${origin}${page.path}`)),
  ])
  const inputs: HealthInputs = {
    checkedAt: new Date().toISOString(),
    database: { siteKeyEnabled: status.enabled === true, siteKeySetAt: status.setAt ?? null },
    publicSite: {
      reachable: settings !== null || pages.some((code) => code !== null),
      settings,
      pages: registrationPages.map((page, index) => ({ label: page.label, status: pages[index] })),
    },
    portal: { turnstileSiteKey: Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY), serviceKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) },
    backups,
    camps: { lastEndDate },
  }
  return NextResponse.json({ ok: true, report: buildHealthReport(inputs) }, { headers: { "Cache-Control": "no-store" } })
}
