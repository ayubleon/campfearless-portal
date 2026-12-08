import { describe, expect, it } from "vitest"
import { byAccessThenPermissions, type Role } from "@/lib/staff"

const role = (name: string, canSignIn: boolean, permissionCount: number): Role => ({
  id: name,
  name,
  description: "",
  canSignIn,
  permissions: Array.from({ length: permissionCount }, (_, index) => `p${index}`),
})

describe("role order", () => {
  it("lists roles that can sign in first, then the others, each with the most permissions first", () => {
    const roles = [role("Tag only", false, 0), role("Registrar", true, 3), role("Finance", true, 7), role("Gate", false, 0), role("Lead", true, 10)]
    expect([...roles].sort(byAccessThenPermissions).map((entry) => entry.name)).toEqual(["Lead", "Finance", "Registrar", "Tag only", "Gate"])
  })

  it("keeps roles that tie in the order they already had", () => {
    const roles = [role("B", true, 2), role("A", true, 2)]
    expect([...roles].sort(byAccessThenPermissions).map((entry) => entry.name)).toEqual(["B", "A"])
  })
})
