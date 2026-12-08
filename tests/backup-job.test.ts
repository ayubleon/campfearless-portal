import { strFromU8, unzipSync } from "fflate"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { BackupBucket } from "@/lib/backup-storage"

// The cloud backup: it reads every table and picture with the service key and leaves one zip in the bucket.
const rpc = vi.fn()
const download = vi.fn()
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ rpc, storage: { from: (bucket: string) => ({ download: (path: string) => download(bucket, path) }) } }),
}))

const saved = new Map<string, Uint8Array>()
const bucket: BackupBucket = {
  put: async (key, value) => {
    saved.set(key, value)
  },
  list: async ({ prefix }) => ({
    objects: [...saved.keys()].filter((key) => key.startsWith(prefix)).map((key) => ({ key, uploaded: new Date() })),
    truncated: false,
  }),
  delete: async (keys) => {
    for (const key of keys) saved.delete(key)
  },
}

const tables: Record<string, object[]> = {
  people: [{ id: "p1", first_name: "Amani" }],
  staff: [{ id: "s1", email: "sue@mavuno.org", photo_path: "s1/me.jpg" }],
  welcome_content: [{ camp_id: "MYF", image: "https://old.supabase.co/storage/v1/object/public/camp-images/myf/cover.jpg" }],
}

beforeEach(() => {
  saved.clear()
  rpc.mockReset()
  download.mockReset()
  rpc.mockImplementation(async (fn: string, args?: { name: string }) =>
    fn === "backup_tables" ? { data: Object.keys(tables), error: null } : { data: { ok: true, rows: tables[args?.name ?? ""] }, error: null }
  )
  download.mockImplementation(async (bucketName: string, path: string) => ({ data: new Blob([new Uint8Array([bucketName.length, path.length])]), error: null }))
})

const run = async (which: "scheduledPlan" | "onDemandPlan" = "scheduledPlan") => {
  const job = await import("@/lib/backup-job")
  return job.runCloudBackup(bucket, "https://db.test", "service-key", job[which], new Date("2026-11-22T01:00:00Z"))
}

describe("the weekly backup job", () => {
  it("saves one zip in the weekly folder with every table, the pictures and a README, and no Excel file", async () => {
    const result = await run()
    expect(result).toMatchObject({
      key: "weekly/camp-fearless-backup-2026-11-22-0100.zip",
      missingFiles: [],
      rows: { people: 1, staff: 1, welcome_content: 1 },
    })
    expect(result.bytes).toBe(saved.get(result.key)!.length)
    const unzipped = unzipSync(saved.get(result.key)!)
    expect(Object.keys(unzipped).sort()).toEqual(["README.txt", "backup-data.json", "images/camp-images/myf/cover.jpg", "images/profile-photos/s1/me.jpg"])
    const manifest = JSON.parse(strFromU8(unzipped["backup-data.json"]))
    expect(manifest).toMatchObject({ format: "camp-fearless-full-backup", version: 1, demo: false, createdBy: "Automatic backup", tables })
  })

  it("keeps a backup made by the button apart from the automatic ones, so one never hides the other", async () => {
    const result = await run("onDemandPlan")
    expect(result.key).toBe("manual/camp-fearless-backup-2026-11-22-0100.zip")
    expect(JSON.parse(strFromU8(unzipSync(saved.get(result.key)!)["backup-data.json"])).createdBy).toBe("Back up now button")
  })

  it("asks the database for each table with the service key's own function", async () => {
    await run()
    expect(rpc).toHaveBeenCalledWith("backup_table_for_job", { name: "people" })
    expect(rpc).not.toHaveBeenCalledWith("backup_table", expect.anything())
  })

  it("still saves the backup when a picture cannot be fetched, and says which", async () => {
    download.mockImplementation(async (_bucket: string, path: string) =>
      path.startsWith("s1/") ? { data: null, error: new Error("gone") } : { data: new Blob([new Uint8Array([1])]), error: null }
    )
    const result = await run()
    expect(result.missingFiles).toEqual(["profile-photos/s1/me.jpg"])
    expect(strFromU8(unzipSync(saved.get(result.key)!)["README.txt"])).toContain("profile-photos/s1/me.jpg")
  })

  it("saves nothing, and says why, when a table cannot be read", async () => {
    rpc.mockImplementation(async (fn: string, args?: { name: string }) =>
      fn === "backup_tables"
        ? { data: Object.keys(tables), error: null }
        : args?.name === "staff"
          ? { data: null, error: { message: "permission denied" } }
          : { data: { ok: true, rows: [] }, error: null }
    )
    await expect(run()).rejects.toThrow(/staff: permission denied/)
    expect(saved.size).toBe(0)
  })
})
