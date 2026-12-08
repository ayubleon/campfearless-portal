// The colour of the main action buttons in the staff portal, chosen under Appearance in the user menu. The ids are what is saved in the browser and set as
// data-portal-accent on <html> (the colours for each are in app/globals.css). "plain" is the theme's own primary colour: white in dark mode, black in light.
export const portalAccents = [
  { id: "plain", name: "Plain" },
  { id: "orange", name: "Orange" },
  { id: "blue", name: "Blue" },
] as const

export type PortalAccent = (typeof portalAccents)[number]["id"]
export const defaultPortalAccent: PortalAccent = "blue"
export const portalAccentKey = "portal-accent"

export const isPortalAccent = (value: unknown): value is PortalAccent => portalAccents.some((accent) => accent.id === value)
// Whatever was saved, anything unknown (a removed colour, a hand-edited value) becomes the default.
export const parsePortalAccent = (value: unknown): PortalAccent => (isPortalAccent(value) ? value : defaultPortalAccent)

// Runs before first paint (in the root layout's head), like the look's script, so a saved colour never flashes the default first. Every colour that can be saved
// counts, "plain" included: only a missing or unknown value becomes the default, so someone who chose Plain keeps it.
export const portalAccentScript = `try{var a=localStorage.getItem(${JSON.stringify(portalAccentKey)});if(${JSON.stringify(portalAccents.map((accent) => accent.id))}.indexOf(a)<0)a=${JSON.stringify(defaultPortalAccent)};document.documentElement.setAttribute('data-portal-accent',a)}catch(e){document.documentElement.setAttribute('data-portal-accent',${JSON.stringify(defaultPortalAccent)})}`
