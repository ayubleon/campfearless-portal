import { supabase } from "@/lib/supabase"

// The "Back up now" button: asks the server to make a complete backup into the cloud storage. Returns what it made, or the plain reason it could not.
export type CloudBackupResult = { key: string; bytes: number; rows: Record<string, number>; missingFiles: string[]; seconds: number }
const couldNotBackUp = "The backup could not be made."

const isResult = (value: unknown): value is CloudBackupResult =>
  typeof value === "object" &&
  value !== null &&
  "key" in value &&
  typeof value.key === "string" &&
  "bytes" in value &&
  typeof value.bytes === "number" &&
  "rows" in value &&
  typeof value.rows === "object" &&
  value.rows !== null &&
  "missingFiles" in value &&
  Array.isArray(value.missingFiles) &&
  "seconds" in value &&
  typeof value.seconds === "number"

export async function backUpNow(): Promise<{ result: CloudBackupResult } | { problem: string }> {
  if (!supabase) return { problem: couldNotBackUp }
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession()
    const response = await fetch("/api/backup-now", { method: "POST", headers: { Authorization: `Bearer ${session?.access_token ?? ""}` } })
    const answer: unknown = await response.json().catch(() => null)
    if (response.ok && isResult(answer)) return { result: answer }
    return {
      problem: typeof answer === "object" && answer !== null && "message" in answer && typeof answer.message === "string" ? answer.message : couldNotBackUp,
    }
  } catch {
    return { problem: couldNotBackUp }
  }
}

export const totalRows = (rows: Record<string, number>) => Object.values(rows).reduce((sum, count) => sum + count, 0)
