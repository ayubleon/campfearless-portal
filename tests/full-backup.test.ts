import { strFromU8, unzipSync } from "fflate"
import { describe, expect, it } from "vitest"
import { backupZip, campImagesBucket, profilePhotosBucket, referencedFiles, type FullBackup } from "@/lib/full-backup"

const projectAddress = "https://abc.supabase.co/storage/v1/object/public/camp-images"

describe("which pictures a backup must carry", () => {
  it("finds each camp's welcome picture, the poster and the staff photos, once each", () => {
    const files = referencedFiles({
      welcome_content: [
        { camp_id: "MYF", image: `${projectAddress}/myf/cover.jpg` },
        { camp_id: "MYA", image: `${projectAddress}/mya/cover.jpg` },
      ],
      settings: [
        { key: "poster_image", value: `${projectAddress}/poster/poster.png` },
        { key: "paybill_number", value: "400222" },
      ],
      staff: [{ photo_path: "u1/me.jpg" }, { photo_path: "" }, { photo_path: null }, { photo_path: "u1/me.jpg" }],
    })
    expect(files).toEqual([
      { bucket: campImagesBucket, path: "myf/cover.jpg" },
      { bucket: campImagesBucket, path: "mya/cover.jpg" },
      { bucket: campImagesBucket, path: "poster/poster.png" },
      { bucket: profilePhotosBucket, path: "u1/me.jpg" },
    ])
  })

  it("leaves out a picture that is not in this system's own storage, and copes with no pictures at all", () => {
    expect(
      referencedFiles({ welcome_content: [{ image: "https://example.com/elsewhere.jpg" }, { image: null }], settings: [{ key: "poster_image", value: "" }] })
    ).toEqual([])
    expect(referencedFiles({})).toEqual([])
  })
})

describe("the backup zip", () => {
  const backup: FullBackup = {
    createdAt: "2026-11-17T10:00:00.000Z",
    createdBy: "Sue Super",
    demo: false,
    tables: { people: [{ id: "p1", first_name: "Amani" }], registrations: [] },
    files: new Map([[`${campImagesBucket}/myf/cover.jpg`, new Uint8Array([1, 2, 3])]]),
    missingFiles: [`${profilePhotosBucket}/u9/gone.jpg`],
  }
  const readable = new Uint8Array([9, 9, 9])

  it("holds the exact tables, the pictures, the Excel copy and a README that names what is missing", async () => {
    const unzipped = unzipSync(backupZip(backup, readable))
    expect(Object.keys(unzipped).sort()).toEqual([
      "README.txt",
      "backup-data.json",
      "camp-fearless-readable-backup.xlsx",
      `images/${campImagesBucket}/myf/cover.jpg`,
    ])
    const manifest = JSON.parse(strFromU8(unzipped["backup-data.json"]))
    expect(manifest).toMatchObject({
      format: "camp-fearless-full-backup",
      version: 1,
      demo: false,
      tables: backup.tables,
      files: [`${campImagesBucket}/myf/cover.jpg`],
    })
    expect(Array.from(unzipped[`images/${campImagesBucket}/myf/cover.jpg`])).toEqual([1, 2, 3])
    expect(strFromU8(unzipped["README.txt"])).toContain("profile-photos/u9/gone.jpg")
  })

  it("says in the file itself when it was made from demo data and cannot be restored", async () => {
    const unzipped = unzipSync(backupZip({ ...backup, demo: true, missingFiles: [] }, readable))
    expect(JSON.parse(strFromU8(unzipped["backup-data.json"])).demo).toBe(true)
    expect(strFromU8(unzipped["README.txt"])).toContain("CANNOT BE RESTORED")
  })
})
