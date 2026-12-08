"use client"

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react"

import { defaultPortalAccent, parsePortalAccent, portalAccentKey, type PortalAccent } from "@/lib/portal-accent"
import { defaultPortalStyle, parsePortalStyle, portalStyleKey, type PortalStyle } from "@/lib/portal-style"

type StyleContextValue = { style: PortalStyle; setStyle: (style: PortalStyle) => void; accent: PortalAccent; setAccent: (accent: PortalAccent) => void }
const StyleContext = createContext<StyleContextValue | null>(null)

// The portal's look (Classic, Soft or Compact) and its button colour. It is kept as data-portal-style on <html>, not on a wrapper, because dialogs, menus and pop-ups are drawn at
// the end of <body>, outside any wrapper, and must look the same. The inline script in the root layout sets it before first paint; this reads it back,
// changes it, remembers it in this browser, and follows a change made in another tab.
function subscribeToPortalStyle(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-portal-style"] })
  const follow = (event: StorageEvent) => {
    if (event.key !== portalStyleKey) return
    document.documentElement.setAttribute("data-portal-style", parsePortalStyle(event.newValue))
  }
  window.addEventListener("storage", follow)
  return () => {
    observer.disconnect()
    window.removeEventListener("storage", follow)
  }
}
const readPortalStyle = () => parsePortalStyle(document.documentElement.getAttribute("data-portal-style"))
const serverPortalStyle = () => defaultPortalStyle

// The button colour is kept the same way, as data-portal-accent on <html>.
function subscribeToPortalAccent(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-portal-accent"] })
  const follow = (event: StorageEvent) => {
    if (event.key !== portalAccentKey) return
    document.documentElement.setAttribute("data-portal-accent", parsePortalAccent(event.newValue))
  }
  window.addEventListener("storage", follow)
  return () => {
    observer.disconnect()
    window.removeEventListener("storage", follow)
  }
}
const readPortalAccent = () => parsePortalAccent(document.documentElement.getAttribute("data-portal-accent"))
const serverPortalAccent = () => defaultPortalAccent

// Changes an attribute on <html> and remembers it. No colour fades while it changes, so nothing flickers. An element marked data-keep-transition is left out (the look switch's pill, which should glide to the new look).
function applyAndRemember(attribute: string, storageKey: string, value: string) {
  const hold = document.createElement("style")
  hold.appendChild(document.createTextNode("*:not([data-keep-transition]),*::before,*::after{transition:none!important}"))
  document.head.appendChild(hold)
  document.documentElement.setAttribute(attribute, value)
  try {
    localStorage.setItem(storageKey, value)
  } catch {}
  // Reading the computed style forces the browser to apply the change before transitions come back.
  // eslint-disable-next-line @typescript-eslint/no-unused-expressions -- the read is the point; its result is not needed
  window.getComputedStyle(document.body).color
  setTimeout(() => hold.remove(), 1)
}

export function StyleProvider({ children }: { children: ReactNode }) {
  const style = useSyncExternalStore(subscribeToPortalStyle, readPortalStyle, serverPortalStyle)

  const accent = useSyncExternalStore(subscribeToPortalAccent, readPortalAccent, serverPortalAccent)

  const setStyle = (next: PortalStyle) => applyAndRemember("data-portal-style", portalStyleKey, next)
  const setAccent = (next: PortalAccent) => applyAndRemember("data-portal-accent", portalAccentKey, next)

  return <StyleContext.Provider value={{ style, setStyle, accent, setAccent }}>{children}</StyleContext.Provider>
}

export function usePortalStyle() {
  const context = useContext(StyleContext)
  if (!context) throw new Error("usePortalStyle must be used within StyleProvider")
  return context
}
