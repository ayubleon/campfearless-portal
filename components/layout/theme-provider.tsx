"use client"

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react"

type Theme = "light" | "dark"
type ThemeContextValue = { theme: Theme; setTheme: (theme: Theme) => void }

const ThemeContext = createContext<ThemeContextValue | null>(null)

// The inline script in the root layout has already set the class on <html>, so the class is the one source of truth: read it, and re-read when it changes.
function subscribeToThemeClass(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
  return () => observer.disconnect()
}
const readThemeClass = (): Theme => (document.documentElement.classList.contains("dark") ? "dark" : "light")
// Dark is what the portal opens in when nothing is saved, so the first render agrees with the page the script has already set up.
const serverTheme = (): Theme => "dark"

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(subscribeToThemeClass, readThemeClass, serverTheme)

  const updateTheme = (nextTheme: Theme) => {
    // Cards, buttons and inputs fade their colours on hover. Without this, the page background flips at once while they
    // fade slowly from the old theme, which shows as a flash of white (or black). Switch off transitions for the change,
    // except the sliding knob of the theme switch itself, which the same click moves and which should still glide.
    const style = document.createElement("style")
    style.appendChild(document.createTextNode('*:not([data-slot="switch-thumb"]),*::before,*::after{transition:none!important}'))
    document.head.appendChild(style)
    document.documentElement.classList.remove("light", "dark")
    document.documentElement.classList.add(nextTheme)
    try {
      localStorage.setItem("theme", nextTheme)
    } catch {}
    // Reading the computed style forces the browser to apply the change before transitions come back.
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions -- the read is the point; its result is not needed
    window.getComputedStyle(document.body).color
    setTimeout(() => style.remove(), 1)
  }

  return <ThemeContext.Provider value={{ theme, setTheme: updateTheme }}>{children}</ThemeContext.Provider>
}

export function useAppTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error("useAppTheme must be used within ThemeProvider")
  return context
}
