// Profile photos are cropped to a square and shrunk in the browser before they are saved, so a 5 MB phone photo becomes about 20 to 40 KB (the sidebar
// shows it at 32 px, so 256 px stays sharp on a 3x phone). WebP when the browser can write it, otherwise JPEG. The pure rules are here so they can be tested.
const avatarSize = 256
const avatarQuality = 0.8
export const maxPickBytes = 10 * 1024 * 1024 // what someone may choose; it is shrunk long before it is stored
const allowedAvatarTypes = ["image/png", "image/jpeg", "image/webp"]

/** The centred square taken from a picture of this size. */
export function squareCrop(width: number, height: number) {
  const side = Math.min(width, height)
  return { sx: Math.round((width - side) / 2), sy: Math.round((height - side) / 2), side }
}

/** The storage path for a new photo: always inside the person's own folder, with a new name each time so no old copy is served from a cache. */
export const avatarPath = (userId: string, now: number, type: string) => `${userId}/avatar-${now}.${type === "image/jpeg" ? "jpg" : "webp"}`

/** Whether a chosen file can be used as a photo. Returns the reason in words when it can't. */
export function photoProblem(file: { type: string; size: number }): string | null {
  if (!allowedAvatarTypes.includes(file.type)) return "Choose a PNG, JPG or WebP picture."
  if (file.size > maxPickBytes) return "Choose a picture under 10 MB."
  return null
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))

/** Crops to a square and scales to avatarSize. Throws when the browser can't read the picture. */
export async function prepareAvatar(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
  const { sx, sy, side } = squareCrop(bitmap.width, bitmap.height)
  const size = Math.min(avatarSize, side)
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext("2d")
  if (!context) {
    bitmap.close()
    throw new Error("The picture could not be read.")
  }
  context.imageSmoothingQuality = "high"
  context.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size)
  bitmap.close()
  let blob = await toBlob(canvas, "image/webp", avatarQuality)
  if (!blob || blob.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg", 0.85)
  if (!blob) throw new Error("The picture could not be made smaller.")
  return blob
}

// Profile photos are for permanent staff: anyone whose role can view the audit log or download the local backup.
export function mayHavePhoto(can: (permission: "view-audit-log" | "download-backup") => boolean): boolean {
  return can("view-audit-log") || can("download-backup")
}
