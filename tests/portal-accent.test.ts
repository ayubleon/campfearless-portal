import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { defaultPortalAccent, isPortalAccent, parsePortalAccent, portalAccentKey, portalAccents, portalAccentScript } from "@/lib/portal-accent"

// The colour of the main action buttons (Orange, Blue or Plain), chosen under Appearance in the user menu. These tests keep the saved choice safe to read
// before the first paint and keep every colour defined in globals.css.
describe("choosing a button colour", () => {
  it("has three colours with friendly names, and Blue is the default", () => {
    expect(portalAccents.map((accent) => accent.name)).toEqual(["Plain", "Orange", "Blue"])
    expect(defaultPortalAccent).toBe("blue")
  })

  it("accepts only its own ids and falls back to the default for anything else", () => {
    expect(isPortalAccent("blue")).toBe(true)
    for (const bad of ["red", "", null, undefined, 3, "ORANGE"]) expect(parsePortalAccent(bad)).toBe("blue")
    expect(parsePortalAccent("orange")).toBe("orange")
    expect(parsePortalAccent("plain")).toBe("plain") // a deliberate choice of Plain is kept, not turned into the default
  })
})

// Runs the script the root layout puts in <head>, against a fake page, the way the browser would before first paint.
function runScript(saved: string | null | "throws") {
  const attributes: Record<string, string> = {}
  const localStorage = {
    getItem: (key: string) => {
      expect(key).toBe(portalAccentKey)
      if (saved === "throws") throw new Error("blocked")
      return saved
    },
  }
  const document = {
    documentElement: {
      setAttribute: (name: string, value: string) => {
        attributes[name] = value
      },
    },
  }
  new Function("localStorage", "document", portalAccentScript)(localStorage, document)
  return attributes["data-portal-accent"]
}

describe("the script that runs before first paint", () => {
  it("applies a saved colour", () => {
    expect(runScript("blue")).toBe("blue")
    expect(runScript("orange")).toBe("orange")
    expect(runScript("plain")).toBe("plain") // Plain is a real choice now that Blue is the default
  })
  it("uses the default when nothing, or something unknown, was saved, or the browser blocks storage", () => {
    expect(runScript(null)).toBe("blue")
    expect(runScript("green")).toBe("blue")
    expect(runScript("throws")).toBe("blue")
  })
})

describe("the colours in globals.css", () => {
  const css = readFileSync(path.join(__dirname, "../app/globals.css"), "utf8")
  it("gives Orange and Blue their own block and leaves Plain on the theme's primary colour", () => {
    for (const id of ["orange", "blue"]) expect(css).toContain(`[data-portal-accent="${id}"]`)
    expect(css).not.toContain(`[data-portal-accent="plain"]`)
    expect(css).not.toMatch(/:root\s*\{[^}]*--button-primary:/)
  })
})
