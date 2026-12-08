// The plain poster staff upload in Camp setup (Camper poster card). The welcome site prints the camper's name, the camp, its dates and the QR code on it
// at fixed spots, on a 1071 x 1521 pixel poster, so a picture of another shape would put the text over the artwork. These are the rules the upload must meet.
export const posterWidth = 1071
export const posterHeight = 1521
const posterRatio = posterWidth / posterHeight
// Close enough that nothing visible is stretched or cut: within 2% of the poster's shape.
const posterRatioTolerance = 0.02

/** Whether a picture has the poster's shape (portrait, about 1071 x 1521). */
export function posterShapeOk(width: number, height: number) {
  if (width <= 0 || height <= 0) return false
  return Math.abs(width / height - posterRatio) / posterRatio <= posterRatioTolerance
}

/** Whether a picture is wide enough to stay sharp when posted (at least the poster's own width). */
export function posterSizeOk(width: number) {
  return width >= posterWidth
}

/** The message under the field for a picture that doesn't fit, or an empty string when it does. */
export function posterProblem(width: number, height: number) {
  if (!posterShapeOk(width, height))
    return `This picture is ${width} x ${height}. The poster must be portrait, about ${posterWidth} x ${posterHeight} pixels, so the name and QR code land in the right places.`
  if (!posterSizeOk(width))
    return `This picture is only ${width} pixels wide. Use one at least ${posterWidth} pixels wide so it stays sharp when campers post it.`
  return ""
}

// The saved poster: an empty address means the poster built into the welcome site. Sample until the database is connected; lib/hydrate.ts replaces it.
export const posterSetting = { image: "" }
export const builtInPoster = "/poster/background.webp"

export const posterPreviewName = "ABRAHAM"

/** Three days in a row inside the camp's dates, starting on a random day, for the poster preview's sample dates. A camp shorter than three days (or with no dates yet) starts on its first day. */
export function samplePosterDays(campStart: Date | null, campEnd: Date | null, random: () => number = Math.random) {
  const first = campStart ?? new Date(2026, 11, 1)
  const spare = campEnd ? Math.max(0, Math.round((campEnd.getTime() - first.getTime()) / 86400000) - 2) : 0
  const start = new Date(first.getFullYear(), first.getMonth(), first.getDate() + Math.floor(random() * (spare + 1)))
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 2)
  return { start, end }
}

// Where the welcome site prints on the poster (the same layout as lib/draw-poster.ts), in poster pixels. The bottom third is the text area, so the
// artwork should keep it calm. Used for the Preview's guide and the downloadable template.
export type PosterZone = { id: string; label: string; x: number; y: number; width: number; height: number }
const margin = 64
const right = posterWidth - margin
export const posterZones: PosterZone[] = [
  { id: "name", label: "Camper's name", x: margin, y: 1146, width: right - margin, height: 108 },
  { id: "info", label: "Tagline, dates, camp", x: margin, y: 1256, width: 700, height: 156 },
  { id: "qr", label: "QR code", x: right - 156, y: 1256, width: 156, height: 156 },
  { id: "link", label: "Link", x: margin, y: 1444, width: right - margin, height: 62 },
]

export const posterTemplateFileName = "camp-fearless-poster-template.png"

/** The old poster file to remove from storage once a new one is saved: only files this card uploaded (poster/...), and never the one being kept. */
export function replacedPosterPath(previous: string, next: string) {
  const path = previous.match(/\/storage\/v1\/object\/public\/camp-images\/(poster\/[A-Za-z0-9._-]+)$/)?.[1]
  return path && previous !== next ? path : null
}
