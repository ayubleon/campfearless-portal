"use client"

import * as React from "react"
import QRCode from "qrcode"
import { IconDownload } from "@tabler/icons-react"
import { toast } from "sonner"

import { Button } from "@/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/tooltip"

// A QR code for an address. It is worked out from the `value` it is given each time, never saved, so it always matches the link shown beside
// it: change the address and the code changes with it. Always black on white (phone cameras need that contrast), even in dark mode.
const quiet = 2 // the empty border, in modules

// The Camp Fearless mark sits in the middle on a white circle. The code uses the highest error correction (H, which still scans with up to
// 30% of it hidden) because the plate covers a few per cent of it; that is the reason for the "H" below. Keep `plate` small.
const logoSrc = "/camp-fearless-logo-color.svg" // black with the flame and FEARLESS in the brand orange
const plate = 0.28 // the white circle behind the logo, as a share of the code's width
const mark = 0.7 // the logo's size inside that circle (a square this size fits inside it)

const loadLogo = () =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error("The logo could not be loaded"))
    image.src = logoSrc
  })
const loadPicture = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error("The code could not be drawn"))
    image.src = url
  })

// A PNG data URL of the code with the logo in the middle. Falls back to the plain code if the logo can't be loaded, so a QR code always appears.
async function qrPng(value: string, width: number) {
  const url = await QRCode.toDataURL(value, { errorCorrectionLevel: "H", margin: quiet, width, color: { dark: "#000000", light: "#ffffff" } })
  try {
    const [code, logo] = await Promise.all([loadPicture(url), loadLogo()])
    const canvas = document.createElement("canvas")
    canvas.width = code.width
    canvas.height = code.height
    const context = canvas.getContext("2d")
    if (!context) return url
    context.drawImage(code, 0, 0)
    const box = canvas.width * plate
    context.fillStyle = "#ffffff"
    context.beginPath()
    context.arc(canvas.width / 2, canvas.height / 2, box / 2, 0, Math.PI * 2)
    context.fill()
    const inner = box * mark
    context.drawImage(logo, (canvas.width - inner) / 2, (canvas.height - inner) / 2, inner, inner)
    return canvas.toDataURL("image/png")
  } catch {
    return url
  }
}

// An SVG of the code with the logo in the middle (the logo is embedded, so the file stands on its own).
async function qrSvg(value: string) {
  const svg = await QRCode.toString(value, { type: "svg", errorCorrectionLevel: "H", margin: quiet, color: { dark: "#000000", light: "#ffffff" } })
  try {
    const modules = Number(/viewBox="0 0 (\d+)/.exec(svg)?.[1])
    if (!modules) return svg
    const logo = await (await fetch(logoSrc)).text()
    const box = modules * plate
    const inner = box * mark
    const centre = (modules - inner) / 2
    const extra = `<circle cx="${modules / 2}" cy="${modules / 2}" r="${box / 2}" fill="#ffffff"/><image x="${centre}" y="${centre}" width="${inner}" height="${inner}" href="data:image/svg+xml;utf8,${encodeURIComponent(logo)}"/>`
    return svg.replace("</svg>", `${extra}</svg>`)
  } catch {
    return svg
  }
}

export function QrImage({ value, label, size = 96 }: { value: string; label: string; size?: number }) {
  const [picture, setPicture] = React.useState("")
  React.useEffect(() => {
    let current = true
    // On screen the code is drawn as an SVG (the logo inside it is an SVG too), so it stays sharp at any size and on any screen density.
    qrSvg(value)
      .then((svg) => {
        if (current) setPicture(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`)
      })
      .catch(() => {
        if (current) setPicture("")
      })
    return () => {
      current = false
    }
  }, [value, size])
  return picture ? (
    // eslint-disable-next-line @next/next/no-img-element -- the QR code is a picture drawn in the browser (a data address), which the image component cannot fetch or resize
    <img src={picture} alt={`QR code for ${label}`} width={size} height={size} className="shrink-0 rounded-lg border bg-white" />
  ) : (
    <div style={{ width: size, height: size }} className="shrink-0 rounded-lg border bg-muted" />
  )
}

// PNG for screens and WhatsApp, SVG for posters and print.
export function QrDownloads({ value, fileName }: { value: string; fileName: string }) {
  const save = (url: string, extension: string) => {
    const link = document.createElement("a")
    link.href = url
    link.download = `${fileName}.${extension}`
    link.click()
  }
  const download = async (kind: "png" | "svg") => {
    try {
      if (kind === "png") save(await qrPng(value, 1024), "png")
      else {
        const svg = await qrSvg(value)
        const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }))
        save(url, "svg")
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
      toast.success("QR code successfully downloaded")
    } catch {
      toast.error("Failed to download the QR code. Something went wrong on our end. Please try again.")
    }
  }
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button type="button" variant="outline" size="sm" aria-label="Download QR code as PNG" onClick={() => download("png")}>
            <IconDownload />
            PNG
          </Button>
        </TooltipTrigger>
        <TooltipContent>For screens and WhatsApp</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button type="button" variant="outline" size="sm" aria-label="Download QR code as SVG" onClick={() => download("svg")}>
            <IconDownload />
            SVG
          </Button>
        </TooltipTrigger>
        <TooltipContent>For posters and print</TooltipContent>
      </Tooltip>
    </>
  )
}
