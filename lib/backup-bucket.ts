import { getCloudflareContext } from "@opennextjs/cloudflare"

import { isBackupBucket, type BackupBucket } from "@/lib/backup-storage"

// The backup bucket as the running Worker has it, or null when none is attached (local development, the demo, or a Worker without the BACKUPS binding).
export function backupBucket(): BackupBucket | null {
  try {
    const bucket: unknown = Reflect.get(getCloudflareContext().env, "BACKUPS")
    return isBackupBucket(bucket) ? bucket : null
  } catch {
    // getCloudflareContext only works inside a running Worker (or a dev server set up for it); anywhere else there is simply no bucket.
    return null
  }
}
