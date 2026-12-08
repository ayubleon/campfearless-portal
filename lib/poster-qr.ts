// GENERATED from packages/shared/src/poster-qr.ts. Do not edit this copy: change the shared file, then run `node scripts/sync-shared.mjs`.
import QRCode from "qrcode"

// The QR code on the poster, worked out from the address it opens each time a poster is drawn (never a saved picture), so it always matches the link
// printed beside it. Black on white (phone cameras need that contrast) with the Camp Fearless mark on a white circle in the middle. The highest error
// correction (H) still scans with up to 30% hidden, which is why the circle can stay small. A copy of this drawing is in the portal (lib/draw-poster.ts).
const plate = 0.28 // the white circle behind the logo, as a share of the code's width
const mark = 0.7 // the logo's size inside that circle

const loadPicture = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Could not load ${src}`))
    image.src = src
  })

const known = new Map<string, Promise<HTMLImageElement>>()

export function posterQr(value: string): Promise<HTMLImageElement> {
  const cached = known.get(value)
  if (cached) return cached
  const made = (async () => {
    const url = await QRCode.toDataURL(value, { errorCorrectionLevel: "H", margin: 1, width: 624, color: { dark: "#000000", light: "#ffffff" } })
    const code = await loadPicture(url)
    try {
      const logo = await loadPicture("/poster/qr-logo.svg")
      const canvas = document.createElement("canvas")
      canvas.width = code.width
      canvas.height = code.height
      const context = canvas.getContext("2d")
      if (!context) return code
      context.drawImage(code, 0, 0)
      const box = canvas.width * plate
      context.fillStyle = "#ffffff"
      context.beginPath()
      context.arc(canvas.width / 2, canvas.height / 2, box / 2, 0, Math.PI * 2)
      context.fill()
      const inner = box * mark
      context.drawImage(logo, (canvas.width - inner) / 2, (canvas.height - inner) / 2, inner, inner)
      return await loadPicture(canvas.toDataURL("image/png"))
    } catch {
      return code // without the mark it is still a working code
    }
  })()
  known.set(value, made)
  made.catch(() => known.delete(value))
  return made
}
