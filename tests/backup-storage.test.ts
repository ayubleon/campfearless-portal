import { describe, expect, it } from "vitest"

import {
  backupKey,
  isBackupBucket,
  keysToDelete,
  listBackups,
  manualFolder,
  newestBackup,
  saveBackup,
  weeklyFolder,
  type BackupBucket,
  type StoredBackup,
} from "@/lib/backup-storage"

// A bucket in memory that pages its listings (as the real one does) so the paging is exercised.
function memoryBucket(pageSize = 2) {
  const objects = new Map<string, { bytes: Uint8Array; uploaded: Date }>()
  let clock = 0
  const bucket: BackupBucket = {
    put: async (key, value) => {
      clock += 1
      objects.set(key, { bytes: value, uploaded: new Date(2026, 10, 1 + clock) })
    },
    list: async ({ prefix, cursor }) => {
      const keys = [...objects.keys()].filter((key) => key.startsWith(prefix)).sort()
      const from = cursor ? Number(cursor) : 0
      const page = keys.slice(from, from + pageSize)
      const next = from + pageSize
      return { objects: page.map((key) => ({ key, uploaded: objects.get(key)!.uploaded })), truncated: next < keys.length, cursor: String(next) }
    },
    delete: async (keys) => {
      for (const key of keys) objects.delete(key)
    },
  }
  return { bucket, objects }
}

describe("backup names", () => {
  it("name a backup by its UTC date and time, in the folder for its kind, so they sort in time order", () => {
    expect(backupKey(weeklyFolder, new Date("2026-11-22T01:00:07.000Z"))).toBe("weekly/camp-fearless-backup-2026-11-22-0100.zip")
    expect(backupKey(manualFolder, new Date("2026-11-17T13:05:00.000Z"))).toBe("manual/camp-fearless-backup-2026-11-17-1305.zip")
  })
})

describe("keeping only the newest backups", () => {
  const at = (key: string, day: number): StoredBackup => ({ key, uploaded: new Date(2026, 10, day) })
  it("names the oldest ones beyond the number to keep, whatever order they are listed in", () => {
    expect(keysToDelete([at("b", 2), at("d", 4), at("a", 1), at("c", 3)], 2)).toEqual(["b", "a"])
  })
  it("deletes nothing while there are no more than the number to keep", () => {
    expect(keysToDelete([at("a", 1), at("b", 2)], 2)).toEqual([])
    expect(keysToDelete([], 2)).toEqual([])
  })
})

describe("saving a backup", () => {
  it("stores it, and once there are too many removes the oldest of that folder only", async () => {
    const { bucket, objects } = memoryBucket()
    await saveBackup(bucket, manualFolder, 5, new Uint8Array([1]), new Date("2026-10-01T00:00:00Z"))
    for (let week = 0; week < 4; week += 1) await saveBackup(bucket, weeklyFolder, 3, new Uint8Array([week]), new Date(Date.UTC(2026, 10, 1 + week * 7, 1, 0)))
    expect([...objects.keys()].filter((key) => key.startsWith(weeklyFolder)).sort()).toEqual([
      "weekly/camp-fearless-backup-2026-11-08-0100.zip",
      "weekly/camp-fearless-backup-2026-11-15-0100.zip",
      "weekly/camp-fearless-backup-2026-11-22-0100.zip",
    ])
    expect([...objects.keys()].filter((key) => key.startsWith(manualFolder))).toHaveLength(1)
  })

  it("still counts as saved when the tidy-up fails afterwards", async () => {
    const { bucket, objects } = memoryBucket()
    const failing: BackupBucket = {
      ...bucket,
      list: async () => {
        throw new Error("listing failed")
      },
    }
    const key = await saveBackup(failing, weeklyFolder, 1, new Uint8Array([7]), new Date("2026-11-22T01:00:00Z"))
    expect(objects.has(key)).toBe(true)
  })
})

describe("looking at what is stored", () => {
  it("lists every page of a long folder and finds the newest, or none in an empty one", async () => {
    const { bucket } = memoryBucket(2)
    expect(await newestBackup(bucket, weeklyFolder)).toBeNull()
    for (let week = 0; week < 5; week += 1) await bucket.put(`${weeklyFolder}b${week}.zip`, new Uint8Array([week]))
    expect(await listBackups(bucket, weeklyFolder)).toHaveLength(5)
    expect((await newestBackup(bucket, weeklyFolder))?.key).toBe("weekly/b4.zip")
  })

  it("recognises a real bucket by what it can do, and nothing else", () => {
    expect(isBackupBucket(memoryBucket().bucket)).toBe(true)
    expect(isBackupBucket({ put: () => undefined })).toBe(false)
    expect(isBackupBucket(null)).toBe(false)
  })
})
