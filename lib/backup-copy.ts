import { supabase } from "@/lib/supabase"

// After a Super admin downloads a complete backup, a copy is also sent to the private backup bucket (app/api/backup-copy/route.ts decides whether they may).
// The download has already happened, so a failure here is reported and never undoes it. Returns null when the copy was saved, otherwise a plain sentence.
const couldNotSave = "The copy could not be saved to the cloud storage."

export async function saveCloudCopy(zip: Blob): Promise<string | null> {
  if (!supabase) return couldNotSave
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession()
    const response = await fetch("/api/backup-copy", {
      method: "POST",
      headers: { Authorization: `Bearer ${session?.access_token ?? ""}`, "Content-Type": "application/zip" },
      body: zip,
    })
    const answer: unknown = await response.json().catch(() => null)
    if (typeof answer === "object" && answer !== null && "ok" in answer && answer.ok === true) return null
    return typeof answer === "object" && answer !== null && "message" in answer && typeof answer.message === "string" ? answer.message : couldNotSave
  } catch {
    return couldNotSave
  }
}
