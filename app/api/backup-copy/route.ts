import { NextResponse } from "next/server"

import { backupReply, refuseUnlessMayBackUp } from "@/lib/backup-access"
import { backupBucket } from "@/lib/backup-bucket"
import { manualFolder, manualKeep, saveBackup } from "@/lib/backup-storage"

// Keeps a copy of the complete backup a Super admin has just downloaded, in the private backup bucket. The bucket is only reachable from this server.
// A complete backup is some megabytes; anything near this size is not one.
const largestCopyBytes = 80 * 1024 * 1024

export async function POST(request: Request) {
  const refused = await refuseUnlessMayBackUp(request)
  if (refused) return refused

  const bucket = backupBucket()
  if (!bucket) return backupReply("The cloud storage isn't set up on this server.", 501)
  const size = Number(request.headers.get("content-length") ?? "0")
  if (size > largestCopyBytes) return backupReply("That file is too large to be a backup.", 413)
  const bytes = new Uint8Array(await request.arrayBuffer())
  if (bytes.length === 0 || bytes.length > largestCopyBytes) return backupReply("The backup copy was empty or too large.", 400)

  try {
    const key = await saveBackup(bucket, manualFolder, manualKeep, bytes)
    return NextResponse.json({ ok: true, key }, { headers: { "Cache-Control": "no-store" } })
  } catch (failure) {
    console.error("Saving the backup copy failed:", failure instanceof Error ? failure.message : failure)
    return backupReply("The copy could not be saved to the cloud storage.", 500)
  }
}
