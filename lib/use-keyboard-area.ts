// GENERATED from packages/shared/src/use-keyboard-area.ts. Do not edit this copy: change the shared file, then run `node scripts/sync-shared.mjs`.
import * as React from "react"

// On a phone, the on-screen keyboard covers the bottom of the page without making the page shorter, so anything centred on the screen
// (a popup) ends up half under it. The browser does report the part still visible (window.visualViewport); this hook passes that on
// while a keyboard is open, so a popup can centre itself in what is left.

// Below this many pixels of difference it is the address bar sliding, not a keyboard.
const keyboardMinHeight = 120
// Pinch-zoomed in, the visible part shrinks too, but that is the person looking closer, not a keyboard.
const zoomTolerance = 0.01

export type KeyboardArea = { top: number; height: number }

function subscribe(onChange: () => void) {
  const screen = window.visualViewport
  if (!screen) return () => {}
  screen.addEventListener("resize", onChange)
  screen.addEventListener("scroll", onChange)
  return () => {
    screen.removeEventListener("resize", onChange)
    screen.removeEventListener("scroll", onChange)
  }
}

// A text snapshot ("top height"), because the store must return the same value while nothing has changed.
function snapshot() {
  const screen = window.visualViewport
  if (!screen || Math.abs(screen.scale - 1) > zoomTolerance) return ""
  if (window.innerHeight - screen.height < keyboardMinHeight) return ""
  return `${Math.round(screen.offsetTop)} ${Math.round(screen.height)}`
}

const noKeyboard = () => ""

// The part of the page the keyboard leaves visible, in page pixels, or null when no keyboard is open.
export function useKeyboardArea(): KeyboardArea | null {
  const area = React.useSyncExternalStore(subscribe, snapshot, noKeyboard)
  if (area === "") return null
  const [top, height] = area.split(" ").map(Number)
  return { top, height }
}
