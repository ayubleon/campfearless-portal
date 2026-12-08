import { liveMode } from "@/lib/supabase"

// The paybill number and account name campers pay to. They are kept in the database (the settings table) and arrive with Camp setup
// (lib/hydrate.ts), so there is one place to change them. The values below are the demo's own, used only when there is no database.
export const paybill = { number: liveMode ? "" : "400222", account: liveMode ? "" : "1145636#CAMPFEARLESS" }
