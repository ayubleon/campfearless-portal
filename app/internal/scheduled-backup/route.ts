import { NextResponse } from "next/server"

import { backupBucket } from "@/lib/backup-bucket"
import { runCloudBackup, scheduledPlan } from "@/lib/backup-job"

// The automatic weekly backup (see lib/backup-job.ts). Only the Worker's own schedule calls this: worker.ts refuses the path to anyone else.
const reply = (body: object, status: number) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })

export async function POST() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY
  const bucket = backupBucket()
  if (!url || !service) return reply({ ok: false, message: "The server has no database address or service key." }, 501)
  if (!bucket) return reply({ ok: false, message: "No backup bucket is attached to this Worker." }, 501)
  try {
    return reply({ ok: true, ...(await runCloudBackup(bucket, url, service, scheduledPlan)) }, 200)
  } catch (failure) {
    const message = failure instanceof Error ? failure.message : "unknown error"
    console.error("The weekly backup failed:", message)
    return reply({ ok: false, message }, 500)
  }
}
