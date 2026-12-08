import { NextResponse } from "next/server"

import { backupReply, refuseUnlessMayBackUp } from "@/lib/backup-access"
import { backupBucket } from "@/lib/backup-bucket"
import { onDemandPlan, runCloudBackup } from "@/lib/backup-job"

// "Back up now" in the Backups card on System health: makes a complete backup on the server right away and keeps it in the cloud storage (folder manual/). It is the same job the
// schedule runs, so pressing it also shows whether the automatic one will work.
export async function POST(request: Request) {
  const refused = await refuseUnlessMayBackUp(request)
  if (refused) return refused

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY
  const bucket = backupBucket()
  if (!url || !service) return backupReply("The server has no service key, so it cannot make a backup.", 501)
  if (!bucket) return backupReply("The cloud storage isn't set up on this server.", 501)
  try {
    return NextResponse.json({ ok: true, ...(await runCloudBackup(bucket, url, service, onDemandPlan)) }, { headers: { "Cache-Control": "no-store" } })
  } catch (failure) {
    const message = failure instanceof Error ? failure.message : "unknown error"
    console.error("Back up now failed:", message)
    return backupReply(`The backup failed: ${message}`, 500)
  }
}
