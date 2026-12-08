// The Camper poster card's Preview: the public site's poster (drawn by the shared lib/poster-canvas.ts) with a sample name, the camp and its dates printed on
// an uploaded picture, so staff see exactly what a camper's poster will look like.
import { format } from "date-fns"
import { publicSite } from "@/lib/camp-data"
import { paintPoster, posterHeight, posterWidth } from "@/lib/poster-canvas"
import { posterZones, type PosterZone } from "@/lib/poster-image"

// The welcome page's main address: the QR code is worked out from it, so the code and the printed link always match what campers get.
const posterLink = `https://${publicSite}`
// "Mon 30th Nov – Thu 3rd December": the first day with a short month, the last day with the full month.
const posterDates = (start: Date, end: Date) => `${format(start, "EEE do MMM")} – ${format(end, "EEE do MMMM")}`
// The poster's font has no ampersand, so the camp's name is spelled out.
const posterCampName = (name: string) => name.replace(/ & /g, " and ")

const W = posterWidth
const H = posterHeight
const previewJpegQuality = 0.92

// Returns the picture and where each printed part really sits on it (measured while drawing), so the Preview's guide is exact.
export type DrawnPoster = { url: string; regions: PosterZone[] }

export async function drawPoster(poster: string, camp: { name: string; start: Date; end: Date }, firstName: string): Promise<DrawnPoster> {
  const canvas = document.createElement("canvas")
  const regions = await paintPoster(canvas, {
    background: poster,
    link: posterLink,
    firstName,
    dates: posterDates(camp.start, camp.end),
    campName: posterCampName(camp.name),
  })
  return { url: canvas.toDataURL("image/jpeg", previewJpegQuality), regions }
}

// A blank template for designers: the poster's size with the areas the welcome site prints on marked and named, so artwork can leave them calm.
// Not a copy of the public site's code, so it lives here only.
export function drawPosterTemplate(): string {
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("No canvas")
  const gradient = ctx.createLinearGradient(0, 0, 0, H)
  gradient.addColorStop(0, "#3b1a6b")
  gradient.addColorStop(1, "#1a0b33")
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, W, H)
  ctx.textAlign = "center"
  ctx.fillStyle = "rgba(255,255,255,0.55)"
  ctx.font = "700 40px sans-serif"
  ctx.fillText("ARTWORK GOES HERE", W / 2, 560)
  ctx.font = "700 26px sans-serif"
  ctx.fillText(`${W} x ${H} px. Keep the marked areas calm: text is printed there.`, W / 2, 610)
  for (const zone of posterZones) {
    ctx.fillStyle = "rgba(255,178,30,0.16)"
    ctx.fillRect(zone.x, zone.y, zone.width, zone.height)
    ctx.setLineDash([14, 10])
    ctx.lineWidth = 3
    ctx.strokeStyle = "#ffb21e"
    ctx.strokeRect(zone.x, zone.y, zone.width, zone.height)
    ctx.setLineDash([])
    ctx.fillStyle = "#ffffff"
    ctx.font = "700 24px sans-serif"
    ctx.fillText(zone.label.toUpperCase(), zone.x + zone.width / 2, zone.y + zone.height / 2 + 8)
  }
  return canvas.toDataURL("image/png")
}
