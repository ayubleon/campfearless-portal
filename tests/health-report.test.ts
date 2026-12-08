import { describe, expect, it } from "vitest"

import { buildHealthReport, type HealthInputs } from "@/lib/health-report"

// The System health page's rules: what counts as working, a warning or broken, and that nothing unknowable is shown as a green tick.
const healthy: HealthInputs = {
  checkedAt: "2026-11-16T10:00:00Z",
  database: { siteKeyEnabled: true, siteKeySetAt: "2026-11-13T09:00:00Z" },
  publicSite: {
    reachable: true,
    settings: { siteKey: true, turnstileSecret: true, turnstileSiteKey: true },
    pages: [
      { label: "MYF", status: 200 },
      { label: "MYA", status: 200 },
      { label: "Facilitator", status: 200 },
    ],
  },
  portal: { turnstileSiteKey: true, serviceKey: true },
  backups: { bucketAttached: true, newestAutomaticAt: "2026-11-15T01:00:00Z", newestAt: "2026-11-15T01:00:00Z" },
  camps: { lastEndDate: null },
}
const withChanges = (changes: Partial<HealthInputs>): HealthInputs => ({ ...healthy, ...changes })
const checkOf = (inputs: HealthInputs, id: string) => buildHealthReport(inputs).checks.find((check) => check.id === id)!

describe("when everything is in place", () => {
  it("reports ok overall, with every check that can be made working", () => {
    const report = buildHealthReport(healthy)
    expect(report.overall).toBe("ok")
    expect(report.checks.filter((check) => check.id !== "email").every((check) => check.status === "ok")).toBe(true)
  })

  it("puts email in manual verification and every other check in automated", () => {
    const kinds = Object.fromEntries(buildHealthReport(healthy).checks.map((check) => [check.id, check.kind]))
    expect(kinds.email).toBe("manual")
    expect(
      Object.entries(kinds)
        .filter(([id]) => id !== "email")
        .every(([, kind]) => kind === "automated")
    ).toBe(true)
  })

  it("never shows a green tick for email, which nothing can check", () => {
    expect(checkOf(healthy, "email").status).toBe("unknown")
    expect(checkOf(healthy, "email").action).toMatch(/password reset email/)
  })
})

describe("the registration handshake", () => {
  it("is a problem when the database insists on it but the site has no SITE_KEY: every registration is being refused", () => {
    const check = checkOf(
      withChanges({ publicSite: { ...healthy.publicSite, settings: { siteKey: false, turnstileSecret: true, turnstileSiteKey: true } } }),
      "handshake"
    )
    expect(check.status).toBe("problem")
    expect(check.detail).toMatch(/refused/)
    expect(check.action).toMatch(/SITE_KEY/)
  })

  it("is only a warning when the database has it switched off, because registration still works", () => {
    expect(checkOf(withChanges({ database: { siteKeyEnabled: false, siteKeySetAt: null } }), "handshake").status).toBe("warning")
  })

  it("is unknown, not working, when the site could not be asked", () => {
    expect(checkOf(withChanges({ publicSite: { reachable: false, settings: null, pages: [] } }), "handshake").status).toBe("unknown")
  })
})

describe("the registration website", () => {
  it("is a problem when it does not answer at all", () => {
    const report = buildHealthReport(withChanges({ publicSite: { reachable: false, settings: null, pages: [{ label: "MYF", status: null }] } }))
    expect(report.overall).toBe("problem")
    expect(report.checks.find((check) => check.id === "registration-site")?.detail).toMatch(/did not answer/)
  })

  it("names each registration page that is not loading", () => {
    const check = checkOf(
      withChanges({
        publicSite: {
          ...healthy.publicSite,
          pages: [
            { label: "MYF", status: 200 },
            { label: "MYA", status: 500 },
            { label: "Facilitator", status: null },
          ],
        },
      }),
      "registration-site"
    )
    expect(check.status).toBe("problem")
    expect(check.detail).toContain("MYA (500)")
    expect(check.detail).toContain("Facilitator (no answer)")
    expect(check.detail).not.toContain("MYF")
  })
})

describe("the robot check", () => {
  it("names only the robot-check settings that are missing, not the handshake", () => {
    const check = checkOf(
      withChanges({ publicSite: { ...healthy.publicSite, settings: { siteKey: true, turnstileSecret: false, turnstileSiteKey: true } } }),
      "robot-check"
    )
    expect(check.status).toBe("problem")
    expect(check.detail).toContain("TURNSTILE_SECRET_KEY")
    expect(check.detail).not.toMatch(/NEXT_PUBLIC_TURNSTILE_SITE_KEY/)
  })

  it("does not blame SITE_KEY when only the handshake setting is missing", () => {
    expect(
      checkOf(
        withChanges({ publicSite: { ...healthy.publicSite, settings: { siteKey: false, turnstileSecret: true, turnstileSiteKey: true } } }),
        "robot-check"
      ).status
    ).toBe("ok")
  })

  it("is unknown when the site could not be asked", () => {
    expect(checkOf(withChanges({ publicSite: { reachable: false, settings: null, pages: [] } }), "robot-check").status).toBe("unknown")
  })
})

describe("the portal's own settings", () => {
  it("lists what is missing, in plain words", () => {
    const check = checkOf(withChanges({ portal: { turnstileSiteKey: false, serviceKey: false } }), "portal-settings")
    expect(check.status).toBe("problem")
    expect(check.detail).toMatch(/sign-in/)
    expect(check.detail).toMatch(/invites/)
  })
})

describe("the overall answer", () => {
  it("is the worst of the checks, and unknown never raises it", () => {
    expect(buildHealthReport(withChanges({ database: { siteKeyEnabled: false, siteKeySetAt: null } })).overall).toBe("warning")
    expect(
      buildHealthReport(withChanges({ database: { siteKeyEnabled: false, siteKeySetAt: null }, portal: { turnstileSiteKey: false, serviceKey: true } })).overall
    ).toBe("problem")
  })
})

describe("the automatic backup", () => {
  const backupsOf = (backups: HealthInputs["backups"]) => checkOf(withChanges({ backups }), "backup")
  const savedDaysBefore = (days: number) => new Date(new Date(healthy.checkedAt).getTime() - days * 24 * 60 * 60 * 1000).toISOString()

  it("is working when last Sunday's backup is there, and says how old it is", () => {
    const check = backupsOf({ bucketAttached: true, newestAutomaticAt: savedDaysBefore(1.5), newestAt: savedDaysBefore(1.5) })
    expect(check.status).toBe("ok")
    expect(check.detail).toMatch(/1 day ago/)
  })

  it("warns that Sunday's backup did not happen once it is over a week old, and calls two missed weeks a problem", () => {
    expect(backupsOf({ bucketAttached: true, newestAutomaticAt: savedDaysBefore(9), newestAt: savedDaysBefore(9) }).status).toBe("warning")
    expect(backupsOf({ bucketAttached: true, newestAutomaticAt: savedDaysBefore(16), newestAt: savedDaysBefore(16) }).status).toBe("problem")
  })

  it("warns, and says what to do, when the storage is not attached or nothing has been saved yet", () => {
    const missingStorage = backupsOf({ bucketAttached: false, newestAutomaticAt: null, newestAt: null })
    expect(missingStorage.status).toBe("warning")
    expect(missingStorage.action).toMatch(/camp-fearless-backups/)
    const nothingYet = backupsOf({ bucketAttached: true, newestAutomaticAt: null, newestAt: null })
    expect(nothingYet.status).toBe("warning")
    expect(nothingYet.detail).toMatch(/Sunday/)
  })
})

describe("the backup once both camps are over", () => {
  // The camps ended on Tuesday 24 November 2026 (their last day finishes at midnight in Kenya, 21:00 UTC).
  const lastEndDate = "2026-11-24"
  const afterCampOf = (checkedAt: string, newestAt: string | null, newestAutomaticAt: string | null = "2026-11-22T01:00:00Z") =>
    checkOf(withChanges({ checkedAt, camps: { lastEndDate }, backups: { bucketAttached: true, newestAutomaticAt, newestAt } }), "backup")

  it("says all is well when the newest backup, taken by hand, was saved after camp ended, even though the weekly one is weeks old", () => {
    const check = afterCampOf("2027-01-10T10:00:00Z", "2026-11-25T09:00:00Z")
    expect(check.status).toBe("ok")
    expect(check.title).toBe("Backup after camp")
    expect(check.detail).toBe("Final post-camp backup saved on 25 Nov 2026 (camp ended 24 Nov). Automatic backups are no longer needed.")
  })

  it("does not count a backup taken during the last day of camp as after camp ended", () => {
    const check = afterCampOf("2026-11-26T10:00:00Z", "2026-11-24T15:00:00Z")
    expect(check.status).toBe("warning")
    expect(check.detail).toMatch(/before camp ended/)
    expect(check.action).toMatch(/Back up now/)
  })

  it("warns when the newest backup is from before camp ended, even if it is only a few days old", () => {
    const check = afterCampOf("2026-11-26T10:00:00Z", "2026-11-22T01:00:00Z")
    expect(check.status).toBe("warning")
    expect(check.detail).toMatch(/saved on 22 November 2026, before camp ended/)
  })

  it("warns when camp is over and no backup exists at all", () => {
    const check = afterCampOf("2026-11-26T10:00:00Z", null, null)
    expect(check.status).toBe("warning")
    expect(check.detail).toMatch(/no backup has been saved/)
  })

  it("keeps the weekly rule while the last day of camp has not finished, and while any camp has no end date", () => {
    expect(afterCampOf("2026-11-24T18:00:00Z", "2026-11-20T01:00:00Z").title).toBe("Automatic backup")
    const undated = checkOf(withChanges({ camps: { lastEndDate: null } }), "backup")
    expect(undated.title).toBe("Automatic backup")
  })

  it("still warns about missing backup storage after camp, because nothing can be known about backups then", () => {
    const check = checkOf(
      withChanges({ checkedAt: "2026-12-30T10:00:00Z", camps: { lastEndDate }, backups: { bucketAttached: false, newestAutomaticAt: null, newestAt: null } }),
      "backup"
    )
    expect(check.status).toBe("warning")
    expect(check.detail).toMatch(/No backup storage is attached/)
  })
})
