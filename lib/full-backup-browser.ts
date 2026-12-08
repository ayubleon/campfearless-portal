import { rpcCall } from "@/lib/api"
import { supabase } from "@/lib/supabase"
import { collectFromSource, isTableRows, type BackupFile, type BackupSource, type FullBackup, type TableRows } from "@/lib/full-backup"
import type { BackupData } from "@/lib/backup"

// The complete backup as the signed-in Super admin takes it from the Backups card on System health: each table is read through the database's own permission check
// (`backup_table`), and the pictures through the storage rules. The weekly job reads the same things with the service key (lib/backup-job.ts).
async function readTable(name: string): Promise<TableRows> {
  const { data, error } = await rpcCall("backup_table", { name })
  if (error) throw new Error(error.message)
  if (typeof data !== "object" || data === null || !("ok" in data) || data.ok !== true || !("rows" in data) || !isTableRows(data.rows)) {
    throw new Error("You don't have access to every table in the backup.")
  }
  return data.rows
}

async function tableNames(): Promise<string[]> {
  const { data, error } = await rpcCall("backup_tables")
  if (error) throw new Error(error.message)
  if (!Array.isArray(data) || !data.every((name) => typeof name === "string"))
    throw new Error("The list of tables in the backup was not what the portal expected.")
  return data
}

async function downloadFile(file: BackupFile): Promise<Uint8Array | null> {
  const { data, error } = await supabase!.storage.from(file.bucket).download(file.path)
  if (error || !data) return null
  return new Uint8Array(await data.arrayBuffer())
}

const browserSource: BackupSource = { tableNames, readTable, downloadFile }

// Demo mode has no database: the readable lists stand in for the tables, and the file says so (and cannot be restored).
export async function collectFullBackup(createdBy: string, demoLists: BackupData["lists"], now = new Date()): Promise<FullBackup> {
  if (!supabase) return { createdAt: now.toISOString(), createdBy, tables: demoLists, files: new Map(), missingFiles: [], demo: true }
  return collectFromSource(browserSource, createdBy, now)
}
