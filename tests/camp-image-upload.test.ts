import { beforeEach, describe, expect, it, vi } from "vitest"

// Where a picture uploaded in Camp setup ends up, and what happens when the storage service refuses it. The storage service is stood in for.
const { upload, getPublicUrl, connection } = vi.hoisted(() => ({ upload: vi.fn(), getPublicUrl: vi.fn(), connection: { on: true } }))
vi.mock("@/lib/supabase", () => ({
  get supabase() {
    return connection.on ? { storage: { from: () => ({ upload, getPublicUrl }) } } : null
  },
}))

import { allowedImageTypes, imageCacheControl, maxImageBytes, uploadCampImage } from "@/lib/camp-image-upload"

const picture = new Blob(["picture"], { type: "image/png" })

beforeEach(() => {
  connection.on = true
  upload.mockReset().mockResolvedValue({ error: null })
  getPublicUrl.mockReset().mockReturnValue({ data: { publicUrl: "https://storage.example/camp-images/myf/picture.png" } })
})

describe("uploading a camp picture", () => {
  it("stores it in the given folder and hands back the public address", async () => {
    const address = await uploadCampImage("myf", picture, "image/png")
    expect(address).toBe("https://storage.example/camp-images/myf/picture.png")
    expect(upload.mock.calls[0][0]).toMatch(/^myf\/\d+-[a-z0-9]+\.png$/)
  })

  it("names a JPEG picture .jpg", async () => {
    await uploadCampImage("poster", picture, "image/jpeg")
    expect(upload.mock.calls[0][0]).toMatch(/^poster\/.+\.jpg$/)
  })

  it("never reuses a name, so a new upload cannot be mistaken for the cached old one", async () => {
    await uploadCampImage("myf", picture, "image/png")
    await uploadCampImage("myf", picture, "image/png")
    expect(upload.mock.calls[0][0]).not.toBe(upload.mock.calls[1][0])
  })

  it("tells the storage the picture's type and lets browsers keep it for a year", async () => {
    await uploadCampImage("myf", picture, "image/webp")
    expect(upload.mock.calls[0][2]).toEqual({ contentType: "image/webp", cacheControl: "31536000" })
    expect(imageCacheControl).toBe("31536000")
  })

  it("passes on the storage service's own reason when it refuses the file", async () => {
    upload.mockResolvedValue({ error: { message: "The object exceeded the maximum allowed size" } })
    await expect(uploadCampImage("myf", picture, "image/png")).rejects.toThrow("The object exceeded the maximum allowed size")
    expect(getPublicUrl).not.toHaveBeenCalled()
  })

  it("fails clearly when the portal is not connected to Supabase", async () => {
    connection.on = false
    await expect(uploadCampImage("myf", picture, "image/png")).rejects.toThrow("Supabase isn't connected.")
  })

  it("accepts the same pictures everywhere, and never an SVG, which can carry scripts", () => {
    expect(allowedImageTypes).not.toContain("image/svg+xml")
    expect(maxImageBytes).toBe(5 * 1024 * 1024)
  })
})
