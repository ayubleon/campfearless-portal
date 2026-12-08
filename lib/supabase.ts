import { createClient, type SupabaseClient } from "@supabase/supabase-js"

// The portal talks to Supabase as the signed-in staff member (the public anon key plus their session). What they may read and change is
// decided by the database: row-level security and the permission checks inside each function (supabase/migrations). Never put the
// service-role key in this project. Without the two variables (see .env.example) there is no client and the portal runs on its sample
// data with the demo sign-in, as before.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null
export const liveMode = supabase !== null
