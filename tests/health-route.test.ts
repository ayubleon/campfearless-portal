import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The health route: only a signed-in Super admin gets an answer, and what it reports comes from the database, the registration site and this portal's settings.
const callerRpc = vi.fn()
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: callerRpc }) }))
// The backup bucket is faked: by default it holds a backup saved just now, and a test can swap it (the rules for the line itself are in health-report.test.ts).
const bucketList = vi.fn()
const bucketIs = vi.fn()
vi.mock("@/lib/backup-bucket", () => ({ backupBucket: () => bucketIs() }))

const request = (token = "Bearer caller-token") => new Request("https://portal.test/api/health", { headers: token ? { authorization: token } : {} })
const registrationSite = (health: { status: number; body: unknown } | "down", pageStatus = 200) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (health === "down") throw new Error("offline")
      if (String(url).endsWith("/api/health")) return { status: health.status, json: async () => health.body } as Response
      return { status: pageStatus } as Response
    })
  )
const goodSettings = { ok: true, siteKey: true, turnstileSecret: true, turnstileSiteKey: true }

async function load(env: { service?: string; turnstile?: string } = { service: "service-key", turnstile: "0x4AAAtest" }) {
  vi.resetModules()
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.test")
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key")
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", env.service ?? "")
  vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", env.turnstile ?? "")
  return await import("@/app/api/health/route")
}

beforeEach(() => {
  bucketList.mockReset()
  bucketList.mockResolvedValue({ objects: [{ key: "weekly/camp-fearless-backup-now.zip", uploaded: new Date() }], truncated: false })
  bucketIs.mockReset()
  bucketIs.mockReturnValue({ list: bucketList, put: vi.fn(), delete: vi.fn() })
  callerRpc.mockReset()
  callerRpc.mockResolvedValue({ data: { ok: true, enabled: true, setAt: "2026-11-13T09:00:00Z" }, error: null })
  vi.spyOn(console, "error").mockImplementation(() => undefined)
  registrationSite({ status: 200, body: goodSettings })
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("GET /api/health", () => {
  it("reports everything working for a Super admin when all is in place", async () => {
    const { GET } = await load()
    const answer = await (await GET(request())).json()
    expect(answer.ok).toBe(true)
    expect(answer.report.overall).toBe("ok")
  })

  it("shows the newest automatic backup, and a warning (not a broken page) when the storage is missing or cannot be read", async () => {
    const { GET } = await load()
    const backupOf = async () => (await (await GET(request())).json()).report.checks.find((check: { id: string }) => check.id === "backup")
    expect(await backupOf()).toMatchObject({ status: "ok" })
    expect(bucketList).toHaveBeenCalledWith({ prefix: "weekly/", cursor: undefined })
    bucketList.mockRejectedValue(new Error("r2 down"))
    expect(await backupOf()).toMatchObject({ status: "warning" })
    bucketIs.mockReturnValue(null)
    expect(await backupOf()).toMatchObject({ status: "warning", detail: expect.stringMatching(/No backup storage is attached/) })
  })

  it("turns the backup line into the after-camp message once the camps' last day is over and a backup was taken after it", async () => {
    const camps = [
      { editionId: "e", campEnd: "2020-01-02", runs: true },
      { editionId: "e", campEnd: "2020-01-05", runs: true },
    ]
    callerRpc.mockImplementation(async (name: string) => ({
      data: name === "camp_setup_state" ? { ok: true, camps } : { ok: true, enabled: true, setAt: "2026-11-13T09:00:00Z" },
      error: null,
    }))
    const { GET } = await load()
    const { report } = await (await GET(request())).json()
    expect(report.checks.find((check: { id: string }) => check.id === "backup")).toMatchObject({
      status: "ok",
      title: "Backup after camp",
      detail: expect.stringMatching(/\(camp ended 5 Jan\)/),
    })
  })

  it("counts a backup saved by hand (manual folder) as the newest, and keeps the normal rule when the camp dates cannot be read", async () => {
    bucketList.mockImplementation(async ({ prefix }: { prefix: string }) => ({
      objects: prefix === "manual/" ? [{ key: "manual/camp-fearless-backup-now.zip", uploaded: new Date() }] : [],
      truncated: false,
    }))
    callerRpc.mockImplementation(async (name: string) =>
      name === "camp_setup_state"
        ? { data: null, error: { message: "down" } }
        : { data: { ok: true, enabled: true, setAt: "2026-11-13T09:00:00Z" }, error: null }
    )
    const { GET } = await load()
    const backup = (await (await GET(request())).json()).report.checks.find((check: { id: string }) => check.id === "backup")
    expect(backup.title).toBe("Automatic backup")
    expect(bucketList).toHaveBeenCalledWith({ prefix: "manual/", cursor: undefined })
  })

  it("refuses a request with no sign-in without asking anything", async () => {
    const { GET } = await load()
    expect((await GET(request(""))).status).toBe(401)
    expect(callerRpc).not.toHaveBeenCalled()
  })

  it("refuses anyone the database does not accept as a Super admin, and runs no checks", async () => {
    callerRpc.mockResolvedValue({ data: { ok: false, reason: "forbidden" }, error: null })
    const { GET } = await load()
    const response = await GET(request())
    expect(response.status).toBe(403)
    expect(fetch).not.toHaveBeenCalled()
  })

  it("says the checks could not run when the database cannot be reached", async () => {
    callerRpc.mockResolvedValue({ data: null, error: { message: "connection refused" } })
    const { GET } = await load()
    const response = await GET(request())
    expect(response.status).toBe(503)
    expect(JSON.stringify(await response.json())).not.toContain("connection refused")
  })

  it("reports a broken registration site when it does not answer", async () => {
    registrationSite("down")
    const { GET } = await load()
    const { report } = await (await GET(request())).json()
    expect(report.overall).toBe("problem")
  })

  it("still reads the site's yes/no list when it answers 503 because a setting is missing", async () => {
    registrationSite({ status: 503, body: { ...goodSettings, ok: false, siteKey: false } })
    const { GET } = await load()
    const { report } = await (await GET(request())).json()
    expect(report.checks.find((check: { id: string }) => check.id === "handshake").status).toBe("problem")
  })

  it("reports the portal's own missing settings", async () => {
    const { GET } = await load({ service: "", turnstile: "" })
    const { report } = await (await GET(request())).json()
    expect(report.checks.find((check: { id: string }) => check.id === "portal-settings").status).toBe("problem")
  })

  it("never puts a secret in its answer", async () => {
    const { GET } = await load()
    const text = JSON.stringify(await (await GET(request())).json())
    for (const secret of ["service-key", "anon-key", "0x4AAAtest", "caller-token"]) expect(text).not.toContain(secret)
  })
})
