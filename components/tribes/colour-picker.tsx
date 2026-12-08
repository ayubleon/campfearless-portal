"use client"

import * as React from "react"

import { TribeDot } from "@/components/tribes/tribe-label"
import { hexToHsv, hsvToHex, isHexColour, type Hsv } from "@/lib/colour"
import { tribeColourChoices } from "@/lib/tribes"
import { Button } from "@/ui/button"
import { Input } from "@/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover"

const keyboardStep = 0.02
const clamp = (value: number) => Math.min(1, Math.max(0, value))

// The square: saturation from left (white) to right (full colour), brightness from bottom (black) to top. Drag, tap or use the arrow keys.
function ShadeSquare({ hsv, onChange }: { hsv: Hsv; onChange: (hsv: Hsv) => void }) {
  const moveTo = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    onChange({ ...hsv, saturation: clamp((event.clientX - box.left) / box.width), brightness: clamp(1 - (event.clientY - box.top) / box.height) })
  }
  const nudge = (event: React.KeyboardEvent) => {
    const change = { ArrowLeft: [-keyboardStep, 0], ArrowRight: [keyboardStep, 0], ArrowUp: [0, keyboardStep], ArrowDown: [0, -keyboardStep] }[event.key]
    if (!change) return
    event.preventDefault()
    onChange({ ...hsv, saturation: clamp(hsv.saturation + change[0]), brightness: clamp(hsv.brightness + change[1]) })
  }
  return (
    <div
      role="group"
      tabIndex={0}
      aria-label="Shade: use the arrow keys to make the colour lighter, darker, stronger or paler"
      className="relative h-36 cursor-crosshair touch-none rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      style={{
        backgroundImage: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), linear-gradient(hsl(${hsv.hue} 100% 50%), hsl(${hsv.hue} 100% 50%))`,
      }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        moveTo(event)
      }}
      onPointerMove={(event) => {
        if (event.buttons > 0) moveTo(event)
      }}
      onKeyDown={nudge}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm"
        style={{ left: `${hsv.saturation * 100}%`, top: `${(1 - hsv.brightness) * 100}%`, backgroundColor: hsvToHex(hsv) }}
      />
    </div>
  )
}

function PickerBody({ colour, onChange }: { colour: string; onChange: (colour: string) => void }) {
  // Hue is kept here: a grey or black has no hue of its own, so working it back out of the hex would throw the slider to red as you drag to a corner.
  const [hsv, setHsv] = React.useState(() => hexToHsv(colour))
  const [typed, setTyped] = React.useState<string | null>(null)
  const hex = hsvToHex(hsv)

  const choose = (next: Hsv) => {
    setHsv(next)
    setTyped(null)
    onChange(hsvToHex(next))
  }
  const type = (text: string) => {
    const digits = text.replace(/[^0-9a-f]/gi, "").slice(0, 6)
    setTyped(digits)
    if (isHexColour(`#${digits}`)) {
      setHsv(hexToHsv(`#${digits}`))
      onChange(`#${digits.toLowerCase()}`)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-between">
        {tribeColourChoices.map((swatch) => (
          <button
            key={swatch}
            type="button"
            aria-label={`Use ${swatch}`}
            aria-pressed={swatch === hex}
            className="size-9 rounded-full outline-offset-2 focus-visible:outline-2 aria-pressed:outline-2 aria-pressed:outline-foreground"
            style={{ backgroundColor: swatch }}
            onClick={() => choose(hexToHsv(swatch))}
          />
        ))}
      </div>
      <ShadeSquare hsv={hsv} onChange={choose} />
      <div className="flex items-center gap-3">
        <TribeDot colour={hex} className="size-8" />
        <input
          type="range"
          min={0}
          max={360}
          aria-label="Hue"
          value={Math.round(hsv.hue)}
          onChange={(event) => choose({ ...hsv, hue: Number(event.target.value) })}
          className="h-3 flex-1 cursor-pointer appearance-none rounded-full [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-white/20 [&::-webkit-slider-thumb]:shadow-sm"
          style={{ backgroundImage: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }}
        />
      </div>
      <label className="flex items-center gap-3 text-sm font-medium">
        <span className="w-9 shrink-0">Hex</span>
        <Input
          aria-label="Hex colour"
          className="tabular-nums uppercase"
          value={typed ?? hex.slice(1)}
          onChange={(event) => type(event.target.value)}
          onBlur={() => setTyped(null)}
        />
      </label>
    </div>
  )
}

// A round colour button that opens a small picker: a few common colours, a square for shade, a slider for hue, and the hex code to type or paste.
export function ColourPicker({ name, colour, onChange }: { name: string; colour: string; onChange: (colour: string) => void }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="icon" aria-label={`Colour of ${name || "this tribe"}`}>
          <TribeDot colour={colour} className="size-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 bg-popover dark:bg-muted">
        <PickerBody colour={colour} onChange={onChange} />
      </PopoverContent>
    </Popover>
  )
}
