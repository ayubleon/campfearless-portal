import nextVitals from "eslint-config-next/core-web-vitals"
import nextTypescript from "eslint-config-next/typescript"

// The portal's code checker (pnpm lint). It runs the Next.js rules for React, hooks, accessibility and TypeScript on the portal's own code; the
// shadcn component folder (ui/) and generated output are left out. Real mistakes (a hook called in the wrong place, an impure call while drawing,
// an unused import) fail the check. One rule is only a warning: "set-state-in-effect" flags the common pattern of loading data in an effect and
// storing it, which the portal uses on purpose in many screens; it is listed so it stays visible without blocking.
const config = [
  ...nextVitals,
  ...nextTypescript,
  // Plain apostrophes in screen text ("can't") are used everywhere and render fine, so that style rule is off.
  { rules: { "react-hooks/set-state-in-effect": "warn", "react/no-unescaped-entities": "off" } },
  { ignores: [".next/**", ".open-next/**", "node_modules/**", "ui/**", "next-env.d.ts", "tests/**"] },
]
export default config
