// Colour maths for the colour picker: a colour as hue (0 to 360), saturation and brightness (0 to 1) is what the picker's square and slider move through;
// a colour as "#rrggbb" is what is stored.
export type Hsv = { hue: number; saturation: number; brightness: number }

const hexPattern = /^#[0-9a-f]{6}$/i
export const isHexColour = (text: string) => hexPattern.test(text)

export function hexToHsv(hex: string): Hsv {
  const [red, green, blue] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
  const brightness = Math.max(red, green, blue)
  const range = brightness - Math.min(red, green, blue)
  let hue = 0
  if (range !== 0) {
    if (brightness === red) hue = ((green - blue) / range) % 6
    else if (brightness === green) hue = (blue - red) / range + 2
    else hue = (red - green) / range + 4
  }
  return { hue: (hue * 60 + 360) % 360, saturation: brightness === 0 ? 0 : range / brightness, brightness }
}

export function hsvToHex({ hue, saturation, brightness }: Hsv): string {
  const channelAt = (offset: number) => {
    const position = (offset + hue / 60) % 6
    return brightness * (1 - saturation * Math.max(0, Math.min(position, 4 - position, 1)))
  }
  return `#${[5, 3, 1]
    .map((offset) =>
      Math.round(channelAt(offset) * 255)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`
}
