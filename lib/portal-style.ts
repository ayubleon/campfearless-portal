// The three looks of the staff portal. The names are what people see; the ids are what is saved in the browser and set as data-portal-style on <html>
// (the tokens for each are in app/globals.css). Only the portal uses this: the public site has no switcher and never sets the attribute.
export const portalStyles = [
  { id: "classic", name: "Classic", corner: 5 },
  { id: "soft", name: "Soft", corner: 9 },
  { id: "mira", name: "Compact", corner: 3 },
] as const

export type PortalStyle = (typeof portalStyles)[number]["id"]
export const defaultPortalStyle: PortalStyle = "classic"
export const portalStyleKey = "portal-style"

export const isPortalStyle = (value: unknown): value is PortalStyle => portalStyles.some((style) => style.id === value)
// Whatever was saved, anything unknown (a removed style, a hand-edited value) becomes the default.
export const parsePortalStyle = (value: unknown): PortalStyle => (isPortalStyle(value) ? value : defaultPortalStyle)

// Runs before first paint (in the root layout's head) so the saved style is on <html> before anything is drawn and the page never flashes the wrong look.
export const portalStyleScript = `try{var s=localStorage.getItem(${JSON.stringify(portalStyleKey)});if(s!==${JSON.stringify("soft")}&&s!==${JSON.stringify("mira")})s=${JSON.stringify(defaultPortalStyle)};document.documentElement.setAttribute('data-portal-style',s)}catch(e){document.documentElement.setAttribute('data-portal-style',${JSON.stringify(defaultPortalStyle)})}`
