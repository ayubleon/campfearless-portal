// Camp images are shrunk in the browser before they are saved, so one big upload can't use up the free Supabase egress (every visitor to the welcome
// page downloads the image). The picture is scaled to at most `posterMaxWidth` pixels wide (the cards show it about 360 px wide, so this stays sharp
// on a 3x phone) and saved as WebP. The smaller of the original and the result is kept, so a file that is already small is never made worse.
export const posterMaxWidth = 1200
const posterQuality = 0.82
export const alreadySmallBytes = 120 * 1024

export function targetSize(width: number, height: number, maxWidth = posterMaxWidth) {
  if (width <= maxWidth) return { width, height }
  return { width: maxWidth, height: Math.max(1, Math.round((height * maxWidth) / width)) }
}

export function formatSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

/** Whether the original is already small enough (in bytes and in width) that it is saved as it is. */
export function isAlreadySmall(bytes: number, width: number) {
  return bytes <= alreadySmallBytes && width <= posterMaxWidth
}

/** The result is used only when it is smaller than the original. */
export function worthKeeping(originalBytes: number, compressedBytes: number) {
  return compressedBytes < originalBytes
}

export type Prepared = { file: Blob; before: number; after: number; compressed: boolean }

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))

/** Shrinks a picture for upload. If the browser can't read or encode it, the original is returned unchanged. */
export async function prepareImage(file: File): Promise<Prepared> {
  const original: Prepared = { file, before: file.size, after: file.size, compressed: false }
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
    if (isAlreadySmall(file.size, bitmap.width)) {
      bitmap.close()
      return original
    }
    const { width, height } = targetSize(bitmap.width, bitmap.height)
    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext("2d")
    if (!context) {
      bitmap.close()
      return original
    }
    context.imageSmoothingQuality = "high"
    context.drawImage(bitmap, 0, 0, width, height)
    let blob = await toBlob(canvas, "image/webp", posterQuality)
    if (!blob || blob.type !== "image/webp") {
      // An older browser that can't write WebP: JPEG on a white background instead.
      const flat = document.createElement("canvas")
      flat.width = width
      flat.height = height
      const flatContext = flat.getContext("2d")
      if (flatContext) {
        flatContext.fillStyle = "#fff"
        flatContext.fillRect(0, 0, width, height)
        flatContext.drawImage(canvas, 0, 0)
        blob = await toBlob(flat, "image/jpeg", 0.85)
      }
    }
    bitmap.close()
    if (!blob || !worthKeeping(file.size, blob.size)) return original
    return { file: blob, before: file.size, after: blob.size, compressed: true }
  } catch {
    return original
  }
}
