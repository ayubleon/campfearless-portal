import { createClient } from "@supabase/supabase-js"

import { manualFolder, manualKeep, saveBackup, weeklyFolder, weeklyKeep, type BackupBucket } from "@/lib/backup-storage"
import { backupZip, collectFromSource, isTableRows, type BackupSource } from "@/lib/full-backup"

// A backup made on the portal's server and kept in the private backup bucket: the automatic one on a schedule (worker.ts) and the "Back up now" button
// (app/api/backup-now/route.ts). It reads with the service key (backup_table_for_job, which only that key may call) because the scheduled one has no one signed in.
// It leaves out the readable Excel file: nobody is there to open it, and the zip's data file is what a restore reads.
export type BackupPlan = { folder: string; keep: number; madeBy: string }
// The automatic ones are kept apart from the ones made by hand, so a failing schedule is never hidden by someone pressing the button.
export const scheduledPlan: BackupPlan = { folder: weeklyFolder, keep: weeklyKeep, madeBy: "Automatic backup" }
export const onDemandPlan: BackupPlan = { folder: manualFolder, keep: manualKeep, madeBy: "Back up now button" }
// A low compression level on purpose: the server is allowed only so much processing time per run, and a bigger file costs nothing that matters.
const zipLevel = 1

// What the person who pressed the button is told: where it went, how big it is, how many rows of each table it holds, and any picture that could not be added.
export type BackupJobResult = { key: string; bytes: number; rows: Record<string, number>; missingFiles: string[]; seconds: number }

export async function runCloudBackup(
  bucket: BackupBucket,
  supabaseUrl: string,
  serviceKey: string,
  plan: BackupPlan,
  now = new Date()
): Promise<BackupJobResult> {
  const started = Date.now()
  const client = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const source: BackupSource = {
    tableNames: async () => {
      const { data, error } = await client.rpc("backup_tables")
      if (error) throw new Error(error.message)
      if (!Array.isArray(data) || !data.every((name) => typeof name === "string")) throw new Error("The list of tables was not what the job expected.")
      return data
    },
    readTable: async (name) => {
      const { data, error } = await client.rpc("backup_table_for_job", { name })
      if (error) throw new Error(`${name}: ${error.message}`)
      if (typeof data !== "object" || data === null || !("rows" in data) || !isTableRows(data.rows))
        throw new Error(`${name}: the database did not answer with rows.`)
      return data.rows
    },
    downloadFile: async (file) => {
      const { data, error } = await client.storage.from(file.bucket).download(file.path)
      if (error || !data) return null
      return new Uint8Array(await data.arrayBuffer())
    },
  }
  const backup = await collectFromSource(source, plan.madeBy, now)
  const zip = backupZip(backup, null, zipLevel)
  const key = await saveBackup(bucket, plan.folder, plan.keep, zip, now)
  return {
    key,
    bytes: zip.length,
    missingFiles: backup.missingFiles,
    seconds: Math.round((Date.now() - started) / 100) / 10,
    rows: Object.fromEntries(Object.entries(backup.tables).map(([table, list]) => [table, list.length])),
  }
}
