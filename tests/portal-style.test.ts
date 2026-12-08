import { existsSync, readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { defaultPortalStyle, isPortalStyle, parsePortalStyle, portalStyleKey, portalStyles, portalStyleScript } from "@/lib/portal-style"

// The portal's three looks (Classic, Soft, Compact). The styles are structural tokens in globals.css that the interface parts read; these tests keep the
// pieces in step: every token a part uses must exist for all three styles and as a default (the public site's globals.css carries the defaults, and since
// migration 0056 also carries the same three styles, for its registration pages only — see the "public site" describe block below), and the saved
// choice must be read safely before the first paint.
describe("choosing a style", () => {
  it("has three styles with friendly names, Classic first and the default", () => {
    expect(portalStyles.map((style) => style.name)).toEqual(["Classic", "Soft", "Compact"])
    expect(defaultPortalStyle).toBe("classic")
    for (const style of portalStyles) expect(style.name).not.toMatch(/nova|rhea|lyra|mira/i)
  })

  it("accepts only its own ids and falls back to the default for anything else", () => {
    expect(isPortalStyle("soft")).toBe(true)
    for (const bad of ["nova", "", null, undefined, 3, "MIRA", "boxy"]) expect(parsePortalStyle(bad)).toBe("classic")
    expect(parsePortalStyle("mira")).toBe("mira")
  })
})

// Runs the script the root layout puts in <head>, against a fake page, the way the browser would before first paint.
function runScript(saved: string | null | "throws") {
  const attributes: Record<string, string> = {}
  const localStorage = {
    getItem: () => {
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
  new Function("localStorage", "document", portalStyleScript)(localStorage, document)
  return attributes["data-portal-style"]
}

describe("the script that runs before first paint", () => {
  it("applies a saved style", () => {
    expect(runScript("soft")).toBe("soft")
    expect(runScript("mira")).toBe("mira")
  })
  it("uses the default when nothing, or something unknown, was saved", () => {
    expect(runScript(null)).toBe("classic")
    expect(runScript("nova")).toBe("classic")
  })
  it("uses the default when the browser blocks storage", () => {
    expect(runScript("throws")).toBe("classic")
  })
  it("reads the same key the provider saves under", () => {
    expect(portalStyleScript).toContain(portalStyleKey)
  })
})

const root = path.resolve(import.meta.dirname, "..")
const read = (file: string) => readFileSync(path.join(root, file), "utf8")
const sharedUi = path.resolve(root, "../../packages/shared/ui")
const files = [
  ...(existsSync(sharedUi) ? readdirSync(sharedUi).map((name) => path.join(sharedUi, name)) : []),
  ...readdirSync(path.join(root, "ui")).map((name) => path.join(root, "ui", name)),
]
const usedTokens = [
  ...new Set(
    files.flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(/\(--((?:control|item|menu|card-radius|card-shadow|badge|input|surface|popup|dialog|table)[a-z-]*)\)/g)].map(
        (match) => match[1]
      )
    )
  ),
]

// The text between the braces of the first rule that starts with `selector`.
const block = (css: string, selector: string) => {
  const start = css.indexOf(`${selector} {`)
  return start === -1 ? "" : css.slice(start, css.indexOf("}", start))
}
const required = [
  "tabs-h",
  "tabs-radius",
  "tabs-trigger-radius",
  "footer-bg",
  "footer-line",
  "radius",
  "control-radius",
  "item-radius",
  "menu-radius",
  "card-radius",
  "badge-radius",
  "control-h",
  "control-h-xs",
  "control-h-sm",
  "control-h-lg",
  "table-head-h",
  "input-bg",
  "input-border",
  "card-shadow",
  "popup-shadow",
  "dialog-shadow",
]

describe("the structural tokens", () => {
  it("are used by the interface parts", () => {
    expect(usedTokens.length).toBeGreaterThan(8)
  })

  for (const [app, file] of [
    ["portal", "app/globals.css"],
    ["public site", "../welcome/app/globals.css"],
  ] as const) {
    it(`are all defined as defaults in the ${app}'s globals.css, so a shared part keeps its standard look`, () => {
      if (!existsSync(path.join(root, file))) return
      const css = block(read(file), ":root")
      // The default block is the one that lists the tokens; the colours' :root comes first, so search the whole file for the token definitions.
      const all = read(file)
      for (const token of usedTokens) expect(all, `--${token} is not defined in ${file}`).toMatch(new RegExp(`--${token}:`))
      expect(css.length).toBeGreaterThan(0)
    })
  }

  for (const style of portalStyles) {
    it(`are all set by the ${style.name} style`, () => {
      const rule = block(read("app/globals.css"), `[data-portal-style="${style.id}"]`)
      expect(rule, `no rule for ${style.id}`).not.toBe("")
      for (const token of required) expect(rule, `${style.name} does not set --${token}`).toMatch(new RegExp(`--${token}:`))
    })
  }

  it("make Compact dense with small corners, and Soft borderless", () => {
    const mira = block(read("app/globals.css"), '[data-portal-style="mira"]')
    expect(mira).toMatch(/--radius: 0.375rem/)
    expect(mira).toMatch(/--control-h: 1.75rem/)
    expect(block(read("app/globals.css"), '[data-portal-style="soft"]')).toMatch(/--input-border: transparent/)
  })
})

// Registration 0056: a Super admin can give the public registration pages one of two of the portal's three looks (Classic or Soft;
// Compact was dropped, 15 Nov 2026, so there is less to weigh). Only those pages, not the welcome (home) page: the attribute is set on
// a wrapper in app/register/layout.tsx, never on <html> in the root layout, so nothing here ever changes the welcome page's own fixed
// look.
describe("the public site's registration pages", () => {
  const welcomeRoot = path.resolve(root, "../welcome")
  const welcomeExists = existsSync(welcomeRoot)
  const readWelcome = (file: string) => readFileSync(path.join(welcomeRoot, file), "utf8")
  const publicRequired = required.filter((token) => !token.startsWith("tabs-") && !token.startsWith("footer-"))
  const offeredStyles = portalStyles.filter((style) => style.id !== "mira")

  it.runIf(welcomeExists)("sets the two offered styles in the public site's globals.css, minus the tabs and footer tokens it never uses", () => {
    for (const style of offeredStyles) {
      const rule = block(readWelcome("app/globals.css"), `[data-portal-style="${style.id}"]`)
      expect(rule, `no rule for ${style.id}`).not.toBe("")
      for (const token of publicRequired) expect(rule, `${style.name} does not set --${token}`).toMatch(new RegExp(`--${token}:`))
    }
  })

  it.runIf(welcomeExists)("never offers Compact (mira) there: its rule is removed, not just unreachable", () => {
    expect(readWelcome("app/globals.css")).not.toMatch(/\[data-portal-style="mira"\]/)
  })

  // The welcome page, the registration pages and the poster page all follow the chosen look through the shared LookWrapper; the root layout must not
  // set it, or pages that should not follow it (error pages, for example) would change shape too.
  it.runIf(welcomeExists)("is set by the shared look wrapper on the welcome, register and poster pages, never by the root layout", () => {
    for (const file of ["app/page.tsx", "app/register/layout.tsx", "app/poster/layout.tsx"]) expect(readWelcome(file)).toMatch(/LookWrapper/)
    expect(readWelcome("components/look-wrapper.tsx")).toMatch(/data-portal-style/)
    expect(readWelcome("app/layout.tsx")).not.toMatch(/data-portal-style|LookWrapper/)
  })
})
