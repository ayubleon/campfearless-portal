import { describe, expect, it } from "vitest"

import { portalThemeKey, portalThemeScript } from "@/lib/portal-theme"

// The theme script runs in the root layout's head before the first paint. Run it against a fake page, the way the browser would.
function runScript(saved: string | null | "throws") {
  const classes: string[] = []
  const localStorage = {
    getItem: (key: string) => {
      expect(key).toBe(portalThemeKey)
      if (saved === "throws") throw new Error("blocked")
      return saved
    },
  }
  const document = {
    documentElement: {
      classList: {
        add: (name: string) => {
          classes.push(name)
        },
      },
    },
  }
  new Function("localStorage", "document", portalThemeScript)(localStorage, document)
  return classes
}

describe("the theme the portal opens in", () => {
  it("is dark when nothing is saved, something unknown is saved, or the browser blocks storage", () => {
    expect(runScript(null)).toEqual(["dark"])
    expect(runScript("system")).toEqual(["dark"])
    expect(runScript("throws")).toEqual(["dark"])
  })

  it("keeps a theme someone chose, light or dark", () => {
    expect(runScript("light")).toEqual(["light"])
    expect(runScript("dark")).toEqual(["dark"])
  })
})
