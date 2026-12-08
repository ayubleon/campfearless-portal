import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

import { readJsonLimited } from "@/lib/read-json"
import { isEmail, isUuid } from "@/lib/validation"

// Invites a staff member by email. The database decides everything about the invite (who may invite, into which role, whether the email is already
// taken) and records it: check_invite says yes or no before anything is sent, and record_invite saves the pending staff row and the audit entry
// together afterwards (migration 0050). Both run as the signed-in caller. The service key (SUPABASE_SERVICE_ROLE_KEY, a server-side variable that
// must never reach the browser) is used for one thing only: creating the account and sending the email, which needs it.
//
// Someone invited before, who already opened their link and set a password (for example a person who was removed and is now invited again,
// migration 0067), still has that login, and the sign-in service won't send an invite to it. They get a choose-a-password email instead; it
// lands on the same set-up page, which sees the pending invite and asks them to confirm their details.
const reply = (message: string, status: number) => NextResponse.json({ ok: false, message }, { status })

// Fixed wording for failures whose real cause (a provider's own message, a database error) can hold internal detail. The cause goes to the log instead.
const emailNotSent = "The invite email couldn't be sent. Ask an admin to check that email sending is working, then try again."
const checkFailed = "The invite couldn't be checked right now. Please try again."
const orphanedLogin =
  "The invite couldn't be completed, and a login may have been left without a staff record. Ask an admin to check the account for this email."

type Body = { email?: string; roleId?: string; access?: string; person?: { firstName?: string; lastName?: string; phone?: string } }
type Answer = { ok?: boolean; reason?: string; message?: string; existing?: boolean; accountId?: string; setUp?: boolean }

// Sends the email that lets them in, and answers the id of their login (null when the email couldn't be sent).
async function sendSetUpEmail(auth: SupabaseClient["auth"], email: string, check: Answer, redirectTo: string): Promise<string | null> {
  if (check.setUp && check.accountId) {
    const { error } = await auth.resetPasswordForEmail(email, { redirectTo })
    if (error) {
      console.error("resetPasswordForEmail failed:", error.message)
      return null
    }
    return check.accountId
  }
  const { data: invited, error } = await auth.admin.inviteUserByEmail(email, { redirectTo })
  if (error || !invited.user) {
    console.error("inviteUserByEmail failed:", error?.message)
    return null
  }
  return invited.user.id
}

const statusOf = (answer: Answer) => (answer.reason === "forbidden" ? 403 : answer.reason === "conflict" ? 409 : 400)

export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !anon) return reply("Supabase isn't connected.", 501)
  if (!service) return reply("Invites aren't set up yet: the server has no service key (SUPABASE_SERVICE_ROLE_KEY).", 501)

  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "")
  if (!token) return reply("Sign in again to invite someone.", 401)
  const caller = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } })

  // A body this large is never a real invite.
  const read = await readJsonLimited(request, 4096)
  if (!read.ok) return reply(read.status === 413 ? "That request is too large." : "Enter a valid email and choose a role.", read.status)
  const body = read.value as Body | null
  const email = (body?.email ?? "").trim().toLowerCase()
  const roleId = body?.roleId
  if (!isEmail(email) || !isUuid(roleId)) return reply("Enter a valid email and choose a role.", 400)
  const access = body?.access === "MYF only" ? "myf" : body?.access === "MYA only" ? "mya" : "both"

  // Optional: the invite starts from someone who registered as a facilitator, so their name and phone are filled in (they confirm them when they set up).
  const first = (body?.person?.firstName ?? "").trim()
  const last = (body?.person?.lastName ?? "").trim()
  const phone = (body?.person?.phone ?? "").trim()
  const person = first || last || phone ? { first_name: first, last_name: last, phone } : null
  const rules = { email, role_id: roleId, access, person }

  // 1. Is this invite allowed? Nothing is created or sent until the database says yes.
  const { data: checked, error: checkError } = await caller.rpc("check_invite", rules)
  if (checkError) {
    console.error("check_invite failed:", checkError.message)
    return reply(checkFailed, 500)
  }
  const check = checked as Answer | null
  if (!check?.ok) {
    if (check?.reason === "forbidden" && !check.message) return reply("You don't have access to invite users.", 403)
    return reply(check?.message ?? "The invite couldn't be checked.", check ? statusOf(check) : 500)
  }

  // 2. Create the account and send the email. The link goes to this portal's own address, never to whatever the request says it came from.
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } })
  const origin = process.env.PORTAL_URL?.replace(/\/+$/, "") ?? new URL(request.url).origin
  const userId = await sendSetUpEmail(admin.auth, email, check, `${origin}/set-password`)
  if (!userId) return reply(emailNotSent, 502)

  // 3. Record it: the pending staff row and the audit entry are saved together, or not at all.
  const { data: recorded, error: recordError } = await caller.rpc("record_invite", { user_id: userId, ...rules })
  const record = recorded as Answer | null
  if (recordError || !record?.ok) {
    // The email has gone out but nothing was saved. Remove the account that was just created, so no one is left with a login and no staff record
    // (and the link in the email stops working). An invite sent again to someone who already had a login (pending or removed) keeps it.
    if (!check.existing) {
      const cleanedUp = await admin.auth.admin.deleteUser(userId).then(
        ({ error: deleteError }) => !deleteError,
        () => false
      )
      if (!cleanedUp) {
        console.error(`record_invite failed and the new login ${userId} could not be removed.`)
        return reply(orphanedLogin, 500)
      }
    }
    return reply("The invite couldn't be completed, so it was cancelled. Please try again.", 500)
  }
  return NextResponse.json({ ok: true })
}
