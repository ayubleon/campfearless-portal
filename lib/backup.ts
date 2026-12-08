import { format } from "date-fns"
import type { CellObject } from "write-excel-file/browser"
import { campRecords } from "@/lib/camp-data"
import { editions } from "@/lib/editions"
import { campusesByNetwork, initialNetworks } from "@/lib/campuses"
import { campers, facilitators, payments } from "@/lib/records"
import { initialRoles, initialUsers, removedUsers } from "@/lib/staff"
import { supabase } from "@/lib/supabase"
import { rpcCall } from "@/lib/api"

// A local backup: everything the portal holds, as one file the Super admin keeps. Built in the browser from the same lists the screens read,
// fetched fresh from the database (never from the one-minute memory), so it is the data as it is now.
export type BackupFormat = "excel" | "full"
export type BackupData = { createdAt: string; createdBy: string; lists: Record<string, Record<string, unknown>[]> }

const rows = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? (value as Record<string, unknown>[]) : [])

export async function collectBackup(createdBy: string, now = new Date()): Promise<BackupData> {
  let lists: BackupData["lists"]
  if (supabase) {
    const ask = async (fn: "all_records" | "staff_state" | "campuses_state" | "camp_setup_state" | "audit_entries") => {
      const { data, error } = await rpcCall(fn)
      if (error) throw new Error(error.message)
      if (!(data as { ok?: boolean } | null)?.ok) throw new Error("You don't have access to every list in the backup.")
      return data as Record<string, unknown>
    }
    const [records, staff, places, camp, audit] = await Promise.all([
      ask("all_records"),
      ask("staff_state"),
      ask("campuses_state"),
      ask("camp_setup_state"),
      ask("audit_entries"),
    ])
    lists = {
      Campers: rows(records.campers),
      Facilitators: rows(records.facilitators),
      Payments: rows(records.payments),
      Staff: rows(staff.users),
      Roles: rows(staff.roles),
      Networks: rows(places.networks),
      Campuses: rows(places.campuses),
      Editions: rows(camp.editions),
      Camps: rows(camp.camps),
      "Welcome page": rows(camp.welcome),
      "Audit log": rows(audit.entries),
    }
  } else {
    lists = {
      Campers: campers as unknown as Record<string, unknown>[],
      Facilitators: facilitators as unknown as Record<string, unknown>[],
      Payments: payments as unknown as Record<string, unknown>[],
      Staff: [...initialUsers, ...removedUsers] as unknown as Record<string, unknown>[],
      Roles: initialRoles as unknown as Record<string, unknown>[],
      Networks: initialNetworks as unknown as Record<string, unknown>[],
      Campuses: Object.entries(campusesByNetwork).flatMap(([network, names]) => names.map((name) => ({ name, network }))),
      Editions: editions as unknown as Record<string, unknown>[],
      Camps: campRecords.map((camp) => ({ id: camp.id, name: camp.name, ...camp.details })) as unknown as Record<string, unknown>[],
    }
  }
  return { createdAt: now.toISOString(), createdBy, lists }
}

// One spreadsheet cell: text as it reads, lists joined, nested records kept exact as JSON, dates in the portal's day/month/year order.
export function cellText(value: unknown): string {
  if (value === null || value === undefined) return ""
  if (value instanceof Date) return format(value, "dd/MM/yyyy, hh:mm a")
  if (Array.isArray(value)) return value.every((item) => typeof item !== "object" || item === null) ? value.map(cellText).join("; ") : JSON.stringify(value)
  if (typeof value === "object") return JSON.stringify(value)
  return String(value)
}

// The columns of a sheet are every field that appears in any row, in the order first seen.
export function sheetOf(list: Record<string, unknown>[]): { columns: string[]; body: string[][] } {
  const columns: string[] = []
  for (const row of list) for (const key of Object.keys(row)) if (!columns.includes(key)) columns.push(key)
  return { columns, body: list.map((row) => columns.map((column) => cellText(row[column]))) }
}

export const backupFileName = (extension: "xlsx" | "zip", now = new Date()) => `camp-fearless-backup-${format(now, "yyyy-MM-dd-HHmm")}.${extension}`

export async function backupXlsx(data: BackupData): Promise<Blob> {
  const { default: writeExcelFile } = await import("write-excel-file/browser")
  const sheets = Object.entries(data.lists).map(([name, list]) => {
    const { columns, body } = sheetOf(list)
    const header = columns.length ? columns : ["(empty)"]
    return {
      sheet: name.slice(0, 31),
      data: [
        header.map((column): CellObject => ({ value: column, fontWeight: "bold", backgroundColor: "#f4f4f5" })),
        ...body.map((row) => row.map((cell): CellObject => ({ value: cell, type: String }))),
      ],
      columns: header.map((column, index) => ({ width: Math.min(40, Math.max(column.length + 2, ...body.map((row) => (row[index] ?? "").length + 2), 8)) })),
    }
  })
  return writeExcelFile(sheets).toBlob()
}
