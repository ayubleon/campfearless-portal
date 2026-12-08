import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

// Who may use the backup routes: the same people who may download a backup (the `download-backup` permission), decided by the database as the signed-in
// caller, so these routes never have to guess. Returns null when the caller may, otherwise the answer to send back.
export const backupReply = (message: string, status: number) => NextResponse.json({ ok: false, message }, { status, headers: { "Cache-Control": "no-store" } })

export async function refuseUnlessMayBackUp(request: Request): Promise<NextResponse | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anon) return backupReply("Supabase isn't connected.", 501)
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "")
  if (!token) return backupReply("Sign in again to make a backup.", 401)

  const caller = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } })
  const { data: allowed, error } = await caller.rpc("has_permission", { permission: "download-backup" })
  if (error) {
    console.error("has_permission failed:", error.message)
    return backupReply("The backup couldn't be checked right now. Please try again.", 503)
  }
  return allowed === true ? null : backupReply("You don't have access to make backups.", 403)
}
