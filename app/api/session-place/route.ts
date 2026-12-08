import { getCloudflareContext } from "@opennextjs/cloudflare"
import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

import { placeFromCloudflare } from "@/lib/request-place"
import { rpcWith } from "@/lib/rpc"

// Notes roughly where the signed-in person is using the portal from, for the Signed-in devices card (migration 0094). Cloudflare tags each visit
// with an approximate city and country; this reads it and saves it against the caller's current sign-in, as the caller. The database accepts it
// only with the site key header (SITE_KEY, a server-side variable that never reaches the browser), so nobody can record a made-up place by
// calling the database directly. The browser calls this once when the portal opens and ignores the answer: a missing location only leaves a
// blank on that card.
const reply = (status: number, message?: string) => NextResponse.json(message ? { ok: false, message } : { ok: true }, { status })

function cloudflareDetails(): unknown {
  try {
    return getCloudflareContext().cf
  } catch {
    // Outside a running Worker (a plain dev server) there are no Cloudflare details, so there is nothing to note.
    return null
  }
}

export async function POST(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const siteKey = process.env.SITE_KEY
  if (!url || !anon) return reply(501, "Supabase isn't connected.")
  if (!siteKey) {
    console.error("Sign-in locations are not recorded: the portal has no SITE_KEY.")
    return reply(501, "Sign-in locations aren't set up.")
  }
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "")
  if (!token) return reply(401, "Sign in again.")

  const place = placeFromCloudflare(cloudflareDetails())
  // Nothing to note: no Cloudflare details, or an address Cloudflare couldn't place.
  if (!place) return new NextResponse(null, { status: 204 })
  const caller = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}`, "x-site-key": siteKey } },
    auth: { persistSession: false },
  })
  const { data, error } = await rpcWith(caller, "note_session_place", place)
  if (error) {
    console.error("note_session_place failed:", error.message)
    return reply(500, "The location couldn't be saved.")
  }
  const answer: unknown = data
  const saved = typeof answer === "object" && answer !== null && Reflect.get(answer, "ok") === true
  return saved ? reply(200) : reply(403, "The location wasn't saved.")
}
