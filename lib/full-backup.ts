import { strToU8, zipSync, type ZipOptions } from "fflate"

// The complete backup: every table exactly as the database holds it, plus the pictures the records point to, in one zip file the Super admin keeps.
// Unlike the readable backup (lib/backup.ts, for looking things up in Excel) this one is meant to be put back: scripts/restore-backup.mjs reads it into
// a new project. The zip also holds the readable Excel file (when there is one) and a short README, so one download is enough.
// This file has no browser or database code in it, so the portal's server can use it for the automatic weekly backup too.
export const backupFormatName = "camp-fearless-full-backup"
const backupFormatVersion = 1

export type TableRows = Record<string, unknown>[]
export type BackupFile = { bucket: string; path: string }
export type FullBackup = {
  createdAt: string
  createdBy: string
  tables: Record<string, TableRows>
  files: Map<string, Uint8Array>
  missingFiles: string[]
  demo: boolean
}

export const campImagesBucket = "camp-images"
export const profilePhotosBucket = "profile-photos"
const campImageAddress = new RegExp(`/storage/v1/object/public/${campImagesBucket}/(.+)$`)
const fileKey = ({ bucket, path }: BackupFile) => `${bucket}/${path}`

const textOf = (value: unknown): string => (typeof value === "string" ? value : "")

// The pictures the records point to: each camp's welcome picture and the shared poster (public addresses in the camp-images bucket) and each
// staff member's profile photo (a path in the private profile-photos bucket). An address that is not one of this project's is left alone.
export function referencedFiles(tables: Record<string, TableRows>): BackupFile[] {
  const addresses = [
    ...(tables.welcome_content ?? []).map((row) => textOf(row.image)),
    ...(tables.settings ?? []).filter((row) => row.key === "poster_image").map((row) => textOf(row.value)),
  ]
  const campImages = addresses.flatMap((address) => {
    const path = campImageAddress.exec(address)?.[1]
    return path ? [{ bucket: campImagesBucket, path: decodeURIComponent(path) }] : []
  })
  const photos = (tables.staff ?? [])
    .map((row) => textOf(row.photo_path))
    .filter((path) => path !== "")
    .map((path) => ({ bucket: profilePhotosBucket, path }))
  const unique = new Map([...campImages, ...photos].map((file) => [fileKey(file), file]))
  return [...unique.values()]
}

// Where a backup's data comes from. The browser reads as the signed-in Super admin (lib/full-backup-browser.ts); the weekly job reads with the service key.
export type BackupSource = {
  tableNames: () => Promise<string[]>
  readTable: (name: string) => Promise<TableRows>
  // null when the picture cannot be fetched
  downloadFile: (file: BackupFile) => Promise<Uint8Array | null>
}

export const isTableRows = (value: unknown): value is TableRows =>
  Array.isArray(value) && value.every((row) => typeof row === "object" && row !== null && !Array.isArray(row))

// A picture that cannot be fetched is reported, not fatal: the records are the backup, and the picture can be uploaded again.
export async function collectFromSource(source: BackupSource, createdBy: string, now = new Date()): Promise<FullBackup> {
  const names = await source.tableNames()
  const tables = Object.fromEntries(await Promise.all(names.map(async (name) => [name, await source.readTable(name)] as const)))
  const downloads = await Promise.all(referencedFiles(tables).map(async (file) => [file, await source.downloadFile(file)] as const))
  const files = new Map<string, Uint8Array>()
  const missingFiles: string[] = []
  for (const [file, bytes] of downloads) {
    if (bytes) files.set(fileKey(file), bytes)
    else missingFiles.push(fileKey(file))
  }
  return { createdAt: now.toISOString(), createdBy, tables, files, missingFiles, demo: false }
}

const readme = (backup: FullBackup, readable: boolean) => `CAMP FEARLESS: COMPLETE BACKUP
Taken ${backup.createdAt} by ${backup.createdBy}.

This file holds everything in the system: every camper, facilitator, payment, discount code, tribe, check-in, staff record, setting and the audit log,
plus the camp pictures and staff photos. It includes medical notes and phone numbers of children: keep it private and delete old copies.

What is inside
  backup-data.json                    every table exactly as stored (this is what a restore reads)${readable ? "\n  camp-fearless-readable-backup.xlsx  the same people and payments as an Excel file, for looking things up" : ""}
  images/                             the camp pictures and staff photos

Not in this file
  Staff passwords (Supabase keeps them; after a restore staff use "Forgot password" on the log in page),
  the registration site key (set it again in the portal) and short-lived records (rate limits, poster look-ups).

To put it back into a new project, follow docs/backup-and-restore.md in the system's code.
${backup.demo ? "\nTHIS FILE WAS MADE FROM DEMO DATA AND CANNOT BE RESTORED.\n" : ""}${backup.missingFiles.length ? `\nPictures that could not be downloaded (upload them again after a restore):\n  ${backup.missingFiles.join("\n  ")}\n` : ""}`

// `readableExcel` is the readable Excel file's bytes, or null when no one is there to make one (the automatic backup leaves it out).
export function backupZip(backup: FullBackup, readableExcel: Uint8Array | null, level: ZipOptions["level"] = 6): Uint8Array {
  const manifest = {
    format: backupFormatName,
    version: backupFormatVersion,
    createdAt: backup.createdAt,
    createdBy: backup.createdBy,
    demo: backup.demo,
    tables: backup.tables,
    files: [...backup.files.keys()],
    missingFiles: backup.missingFiles,
  }
  const entries: Record<string, Uint8Array> = {
    "README.txt": strToU8(readme(backup, readableExcel !== null)),
    "backup-data.json": strToU8(JSON.stringify(manifest)),
  }
  if (readableExcel) entries["camp-fearless-readable-backup.xlsx"] = readableExcel
  for (const [key, bytes] of backup.files) entries[`images/${key}`] = bytes
  // Pictures and the spreadsheet are already compressed, and the JSON squeezes well, so one setting for all is enough. The weekly job asks for a low level:
  // a server is allowed only so much processing time, and a larger file in storage costs nothing that matters.
  return zipSync(entries, { level })
}
