// Where the backups are kept: a private Cloudflare R2 bucket, bound to the portal's Worker as BACKUPS (wrangler.jsonc). Two folders in it:
// "weekly/" holds the automatic Sunday backups, "manual/" holds the copy saved when a Super admin presses Download backup.
// Only what the portal needs from a bucket is described here, so this file (and its tests) needs no Cloudflare library.
export type StoredBackup = { key: string; uploaded: Date }
export type BackupBucket = {
  put(key: string, value: Uint8Array, options?: { httpMetadata?: { contentType: string } }): Promise<unknown>
  list(options: { prefix: string; cursor?: string }): Promise<{ objects: StoredBackup[]; truncated: boolean; cursor?: string }>
  delete(keys: string[]): Promise<void>
}

export const weeklyFolder = "weekly/"
export const manualFolder = "manual/"
// Twelve weeks is a season of registration plus camp; twenty manual copies is plenty to pick from. Older ones are removed so the bucket stays small.
export const weeklyKeep = 12
export const manualKeep = 20

export const isBackupBucket = (value: unknown): value is BackupBucket =>
  typeof value === "object" &&
  value !== null &&
  "put" in value &&
  typeof value.put === "function" &&
  "list" in value &&
  typeof value.list === "function" &&
  "delete" in value &&
  typeof value.delete === "function"

// The time is in UTC, so names sort in time order whoever's computer made them.
export const backupKey = (folder: string, now: Date) =>
  `${folder}camp-fearless-backup-${now.toISOString().slice(0, 10)}-${now.toISOString().slice(11, 13)}${now.toISOString().slice(14, 16)}.zip`

export function keysToDelete(backups: StoredBackup[], keep: number): string[] {
  const newestFirst = [...backups].sort((a, b) => b.uploaded.getTime() - a.uploaded.getTime())
  return newestFirst.slice(keep).map((backup) => backup.key)
}

export async function listBackups(bucket: BackupBucket, folder: string): Promise<StoredBackup[]> {
  const found: StoredBackup[] = []
  let cursor: string | undefined
  do {
    const page = await bucket.list({ prefix: folder, cursor })
    found.push(...page.objects)
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor)
  return found
}

// Saves the file, then removes the oldest beyond `keep`. Returns the name it was saved under. A failure while tidying up does not undo the save.
export async function saveBackup(bucket: BackupBucket, folder: string, keep: number, bytes: Uint8Array, now = new Date()): Promise<string> {
  const key = backupKey(folder, now)
  await bucket.put(key, bytes, { httpMetadata: { contentType: "application/zip" } })
  try {
    const old = keysToDelete(await listBackups(bucket, folder), keep)
    if (old.length > 0) await bucket.delete(old)
  } catch (failure) {
    console.error("Backup saved, but old backups could not be tidied away:", failure)
  }
  return key
}

export async function newestBackup(bucket: BackupBucket, folder: string): Promise<StoredBackup | null> {
  const all = await listBackups(bucket, folder)
  return all.reduce<StoredBackup | null>((newest, current) => (newest === null || current.uploaded > newest.uploaded ? current : newest), null)
}
