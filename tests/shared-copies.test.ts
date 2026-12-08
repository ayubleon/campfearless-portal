import { existsSync, readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { orphanedCopies } from "../../../scripts/sync-shared.mjs"

// The code the portal and the public site must agree on is written once in packages/shared and copied into each app by `node scripts/sync-shared.mjs`:
// plain code (validation rules, the typed database function lists, the registration rules) from packages/shared/src into lib, and the identical
// interface parts (buttons, inputs, dialogs and so on) from packages/shared/ui into ui. This fails when a copy is out of date, which is what happens
// if someone edits the copy, or the shared file, and forgets to run the script. It runs when the repository's own folders are there (as they are in git).
const root = path.resolve(import.meta.dirname, "../../..")
const groups = [
  { label: "src", target: "lib" },
  { label: "ui", target: "ui" },
]

for (const group of groups) {
  describe.skipIf(!existsSync(path.join(root, "packages/shared", group.label)))(`the generated ${group.target} files in this app`, () => {
    it("all still have a shared source (a deleted shared file must have its copy removed)", () => {
      expect(orphanedCopies("portal", { source: path.join(root, "packages/shared", group.label), label: group.label, target: group.target })).toEqual([])
    })
  })
  const sourceDir = path.join(root, "packages/shared", group.label)
  describe.skipIf(!existsSync(sourceDir))(`the shared ${group.label} files in this app`, () => {
    for (const file of existsSync(sourceDir) ? readdirSync(sourceDir).filter((name) => name.endsWith(".ts") || name.endsWith(".tsx")) : []) {
      it(`${group.target}/${file} is the shared file, copied`, () => {
        const expected = `// GENERATED from packages/shared/${group.label}/${file}. Do not edit this copy: change the shared file, then run \`node scripts/sync-shared.mjs\`.\n${readFileSync(path.join(sourceDir, file), "utf8")}`
        expect(readFileSync(path.resolve(import.meta.dirname, "..", group.target, file), "utf8"), "run node scripts/sync-shared.mjs").toBe(expected)
      })
    }
  })
}
