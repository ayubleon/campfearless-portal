// GENERATED from packages/shared/src/poster-canvas.ts. Do not edit this copy: change the shared file, then run `node scripts/sync-shared.mjs`.
import { posterQr } from "@/lib/poster-qr"

// The "is going to camp" poster, drawn in the visitor's own browser on a canvas (no server work, nothing stored). It is drawn here, once, for both the
// public site (the camper's poster) and the portal (staff's Preview in Camp setup), so what staff approve is what campers get.
// Everything is laid out in poster pixels on the 1071 x 1521 background; the numbers follow the approved design.
export const posterWidth = 1071
export const posterHeight = 1521
const W = posterWidth
const H = posterHeight
const margin = 64
const inner = W - margin * 2
const qrSize = 156

// The built-in plain poster, used when staff have not uploaded one in Camp setup.
export const builtInBackground = "/poster/background.webp"

const assets = new Map<string, Promise<{ background: HTMLImageElement; qr: HTMLImageElement; link: HTMLImageElement }>>()

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    // An uploaded poster comes from another address (Supabase Storage). Asking for it with CORS keeps the canvas clean, so the poster can still be saved.
    if (/^https?:/.test(src)) image.crossOrigin = "anonymous"
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Could not load ${src}`))
    image.src = src
  })

// The fonts are loaded by name for the canvas: Panton Black Italic Caps for the name, tagline and camp, Inter bold (and bold italic) for the rest.
const loadFonts = async () => {
  const faces = [
    new FontFace("PosterPanton", "url(/poster/Panton-BlackitalicCaps.otf)"),
    new FontFace("PosterInter", "url(/poster/inter-700.woff2)", { weight: "700" }),
    new FontFace("PosterInter", "url(/poster/inter-700-italic.woff2)", { weight: "700", style: "italic" }),
  ]
  await Promise.all(
    faces.map(async (face) => {
      await face.load()
      document.fonts.add(face)
    })
  )
}

// The uploaded poster is tried first; if it can't be loaded the built-in one is used, so a camper always gets a poster.
const loadBackground = (src: string) => (src === builtInBackground ? loadImage(src) : loadImage(src).catch(() => loadImage(builtInBackground)))

const loadAssets = (src: string, linkAddress: string) => {
  const key = `${src}|${linkAddress}`
  const known = assets.get(key)
  if (known) return known
  const loading = Promise.all([loadFonts(), loadBackground(src), posterQr(linkAddress), loadImage("/poster/link.svg")])
    .then(([, background, qr, link]) => ({ background, qr, link }))
    .catch((error) => {
      assets.delete(key)
      throw error
    })
  assets.set(key, loading)
  return loading
}

// Where the baseline sits for text in a line box of a given height, the way CSS centres it.
const baseline = (ctx: CanvasRenderingContext2D, top: number, lineHeight: number) => {
  const metrics = ctx.measureText("M")
  const ascent = metrics.fontBoundingBoxAscent
  return top + (lineHeight - (ascent + metrics.fontBoundingBoxDescent)) / 2 + ascent
}
const normalLine = (ctx: CanvasRenderingContext2D) => {
  const metrics = ctx.measureText("M")
  return metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent
}

// The black drop shadow under the name and the tagline: one wide and soft, one tight.
const shadowed = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number) => {
  for (const [colour, blur, offset] of [
    ["rgba(0,0,0,0.65)", 14, 4],
    ["rgba(0,0,0,0.8)", 3, 2],
  ] as const) {
    ctx.save()
    ctx.shadowColor = colour
    ctx.shadowBlur = blur
    ctx.shadowOffsetY = offset
    ctx.fillText(text, x, y)
    ctx.restore()
  }
}

// Where each printed part really sits on the picture (measured while drawing), so the portal's Preview guide is exact.
export type PosterRegion = { id: string; label: string; x: number; y: number; width: number; height: number }

// The ink of a line of text at the current font: where its letters really are, a few pixels padded.
const ink = (ctx: CanvasRenderingContext2D, text: string, x: number, base: number) => {
  const m = ctx.measureText(text)
  const pad = 6
  return { x0: x - pad, y0: base - m.actualBoundingBoxAscent - pad, x1: x + m.width + pad, y1: base + m.actualBoundingBoxDescent + pad }
}
const region = (id: string, label: string, box: { x0: number; y0: number; x1: number; y1: number }): PosterRegion => ({
  id,
  label,
  x: box.x0,
  y: box.y0,
  width: box.x1 - box.x0,
  height: box.y1 - box.y0,
})

export type PosterContent = { background: string; link: string; firstName: string; dates: string; campName: string }

// Draws the whole poster onto `canvas` and says where each printed part sits. An uploaded background that can't be loaded falls back to the built-in one.
export async function paintPoster(canvas: HTMLCanvasElement, content: PosterContent): Promise<PosterRegion[]> {
  const { background, qr, link } = await loadAssets(content.background || builtInBackground, content.link)
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("No canvas")
  ctx.drawImage(background, 0, 0, W, H)
  ctx.textBaseline = "alphabetic"
  ctx.textAlign = "left"

  // The name: up to 120px, shrunk until it fits the width. A bigger name takes more height, so the block starts higher.
  const name = content.firstName.toUpperCase()
  let size = 120
  ctx.font = `${size}px PosterPanton`
  while (ctx.measureText(name).width > inner && size > 30) {
    size -= 2
    ctx.font = `${size}px PosterPanton`
  }
  const nameWidth = ctx.measureText(name).width
  const top = 1146 - (size - 96)
  ctx.fillStyle = "#ececef"
  const nameBase = baseline(ctx, top, size * 0.9)
  const nameInk = ink(ctx, name, margin, nameBase)
  shadowed(ctx, name, margin, nameBase)

  // Group 1 is the name and the tagline; group 2 is the dates and the camp. The gap between the groups equals the gap before the link.
  const bandTop = top + size * 0.9 + 2
  const taglineHeight = 44 * 1.1
  ctx.font = "italic 700 28px PosterInter"
  const datesHeight = normalLine(ctx)
  ctx.font = "27px PosterPanton"
  const campHeight = normalLine(ctx)
  const infoHeight = taglineHeight + 26 + datesHeight + 7 + campHeight
  const infoTop = bandTop + Math.max(0, (qrSize - infoHeight) / 2)
  // A long name can run out over the QR's column. Then the QR steps down and gets a little smaller (its bottom edge stays put), so it never touches the name.
  const nameReachesQr = margin + nameWidth > W - margin - qrSize - 12
  const qrBox = nameReachesQr ? { size: 136, top: bandTop + 20 } : { size: qrSize, top: bandTop }

  ctx.font = "44px PosterPanton"
  ctx.fillStyle = "#ffffff"
  const taglineBase = baseline(ctx, infoTop, taglineHeight)
  const taglineInk = ink(ctx, "IS GOING TO CAMP!!", margin, taglineBase)
  shadowed(ctx, "IS GOING TO CAMP!!", margin, taglineBase)

  const datesTop = infoTop + taglineHeight + 26
  ctx.font = "italic 700 28px PosterInter"
  ctx.fillStyle = "#ffb21e"
  const datesBase = baseline(ctx, datesTop, datesHeight)
  const datesText = content.dates
  const datesInk = ink(ctx, datesText, margin, datesBase)
  ctx.fillText(datesText, margin, datesBase)

  ctx.font = "27px PosterPanton"
  ctx.fillStyle = "#ffffff"
  const campBase = baseline(ctx, datesTop + datesHeight + 7, campHeight)
  const campText = content.campName.toUpperCase()
  const campInk = ink(ctx, campText, margin, campBase)
  ctx.fillText(campText, margin, campBase)

  // The QR code: a white tile with soft corners (a small radius, so the corner squares keep their shape) and a shadow.
  const qrX = W - margin - qrBox.size
  ctx.save()
  ctx.shadowColor = "rgba(0,0,0,0.35)"
  ctx.shadowBlur = 24
  ctx.shadowOffsetY = 8
  ctx.fillStyle = "#ffffff"
  ctx.beginPath()
  ctx.roundRect(qrX, qrBox.top, qrBox.size, qrBox.size, 9)
  ctx.fill()
  ctx.restore()
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(qrX, qrBox.top, qrBox.size, qrBox.size, 9)
  ctx.clip()
  ctx.drawImage(qr, qrX, qrBox.top, qrBox.size, qrBox.size)
  ctx.restore()

  // The link pill across the full width.
  ctx.font = "700 28px PosterInter"
  const spanHeight = normalLine(ctx)
  const pillTop = bandTop + qrSize + 32
  const pillHeight = 14 * 2 + spanHeight
  ctx.fillStyle = "rgba(255,255,255,0.16)"
  ctx.beginPath()
  ctx.roundRect(margin, pillTop, inner, pillHeight, pillHeight / 2)
  ctx.fill()
  ctx.strokeStyle = "rgba(255,255,255,0.18)"
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(margin + 1, pillTop + 1, inner - 2, pillHeight - 2, (pillHeight - 2) / 2)
  ctx.stroke()

  const label = "YOU SHOULD BE THERE TOO!"
  ctx.font = "22px PosterPanton"
  const labelWidth = ctx.measureText(label).width
  const labelHeight = normalLine(ctx)
  // A long address (a test site's) is shrunk until the label, icon and link fit inside the pill.
  let linkSize = 28
  ctx.font = `700 ${linkSize}px PosterInter`
  while (labelWidth + 14 + 28 + 14 + ctx.measureText(content.link).width > inner - 48 && linkSize > 14) {
    linkSize -= 1
    ctx.font = `700 ${linkSize}px PosterInter`
  }
  const linkWidth = ctx.measureText(content.link).width
  const total = labelWidth + 14 + 28 + 14 + linkWidth
  const centre = pillTop + pillHeight / 2
  let x = margin + (inner - total) / 2
  ctx.font = "22px PosterPanton"
  ctx.fillStyle = "rgba(255,255,255,0.9)"
  ctx.fillText(label, x, baseline(ctx, centre - labelHeight / 2, labelHeight))
  x += labelWidth + 14
  ctx.drawImage(link, x, centre - 14, 28, 28)
  x += 28 + 14
  ctx.font = `700 ${linkSize}px PosterInter`
  ctx.fillStyle = "#ffffff"
  ctx.fillText(content.link, x, baseline(ctx, centre - spanHeight / 2, spanHeight))

  return [
    // The name box stretches over the whole width a name may use (it shrinks to fit), not just this sample name.
    region("name", "Camper's name", { ...nameInk, x1: W - margin + 6 }),
    region("info", "Tagline, dates, camp", { x0: margin - 6, y0: taglineInk.y0, x1: Math.max(taglineInk.x1, datesInk.x1, campInk.x1), y1: campInk.y1 }),
    { id: "qr", label: "QR code", x: qrX, y: qrBox.top, width: qrBox.size, height: qrBox.size },
    { id: "link", label: "Link", x: margin, y: pillTop, width: inner, height: pillHeight },
  ]
}
