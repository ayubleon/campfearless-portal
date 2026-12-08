import { describe, expect, it, vi } from "vitest"

// With the database connected there is no sample data, and the portal's modules are read before anyone signs in. They must load with empty lists
// and nobody signed in (a crash here is a white screen for everyone, and it only shows up on a build that has Supabase connected).
vi.mock("@/lib/supabase", () => ({ supabase: {}, liveMode: true }))

describe("starting with the database connected", () => {
  it("loads every data module empty, with nobody signed in", async () => {
    const session = await import("@/lib/session")
    const records = await import("@/lib/records")
    const staff = await import("@/lib/staff")
    const editions = await import("@/lib/editions")
    expect(session.currentUser.id).toBe("")
    expect(session.can("check-in")).toBe(false)
    expect([records.campers.length, records.payments.length, records.facilitators.length, staff.initialUsers.length, editions.editions.length]).toEqual([
      0, 0, 0, 0, 0,
    ])
  })
})
