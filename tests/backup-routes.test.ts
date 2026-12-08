import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { isInternalOnlyPath, scheduledBackupPath } from "@/lib/internal-routes"
import type { BackupBucket } from "@/lib/backup-storage"

// The copy kept when a Super admin downloads a backup, the schedule's own route, and the rule that keeps that route closed to the outside.
const callerRpc = vi.fn()
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: callerRpc }) }))
const bucketIs = vi.fn()
vi.mock("@/lib/backup-bucket", () => ({ backupBucket: () => bucketIs() }))
const runJob = vi.fn()
vi.mock("@/lib/backup-job", () => ({
  runCloudBackup: (...args: unknown[]) => runJob(...args),
  scheduledPlan: { folder: "weekly/" },
  onDemandPlan: { folder: "manual/" },
}))

const stored = new Map<string, Uint8Array>()
const bucket: BackupBucket = {
  put: async (key, value) => {
    stored.set(key, value)
  },
  list: async ({ prefix }) => ({
    objects: [...stored.keys()].filter((key) => key.startsWith(prefix)).map((key) => ({ key, uploaded: new Date() })),
    truncated: false,
  }),
  delete: async () => undefined,
}
const copyRequest = (body: BodyInit | null = new Uint8Array([1, 2, 3]), token = "Bearer caller-token") =>
  new Request("https://portal.test/api/backup-copy", { method: "POST", body, headers: token ? { authorization: token } : {} })

function setUpEnvironment(service: string) {
  vi.resetModules()
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.test")
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key")
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", service)
}
const loadCopyRoute = async () => {
  setUpEnvironment("service-key")
  return await import("@/app/api/backup-copy/route")
}
const loadBackUpNowRoute = async () => {
  setUpEnvironment("service-key")
  return await import("@/app/api/backup-now/route")
}
const loadScheduledRoute = async (service = "service-key") => {
  setUpEnvironment(service)
  return await import("@/app/internal/scheduled-backup/route")
}

beforeEach(() => {
  stored.clear()
  callerRpc.mockReset()
  callerRpc.mockResolvedValue({ data: true, error: null })
  bucketIs.mockReset()
  bucketIs.mockReturnValue(bucket)
  runJob.mockReset()
  vi.spyOn(console, "error").mockImplementation(() => undefined)
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe("POST /api/backup-copy", () => {
  it("keeps the file in the manual folder for someone who may download backups", async () => {
    const { POST } = await loadCopyRoute()
    const response = await POST(copyRequest())
    expect(response.status).toBe(200)
    expect(callerRpc).toHaveBeenCalledWith("has_permission", { permission: "download-backup" })
    expect([...stored.keys()]).toHaveLength(1)
    expect([...stored.keys()][0]).toMatch(/^manual\/camp-fearless-backup-.*\.zip$/)
  })

  it("refuses a request with no sign-in, and anyone the database does not allow, and stores nothing", async () => {
    const { POST } = await loadCopyRoute()
    expect((await POST(copyRequest(undefined, ""))).status).toBe(401)
    callerRpc.mockResolvedValue({ data: false, error: null })
    expect((await POST(copyRequest())).status).toBe(403)
    expect(stored.size).toBe(0)
  })

  it("says so plainly when the storage is not attached, when the file is empty, and when the database cannot be asked", async () => {
    const { POST } = await loadCopyRoute()
    bucketIs.mockReturnValue(null)
    expect(await (await POST(copyRequest())).json()).toMatchObject({ ok: false, message: expect.stringMatching(/isn't set up/) })
    bucketIs.mockReturnValue(bucket)
    expect((await POST(copyRequest(new Uint8Array([])))).status).toBe(400)
    callerRpc.mockResolvedValue({ data: null, error: { message: "down" } })
    expect((await POST(copyRequest())).status).toBe(503)
    expect(stored.size).toBe(0)
  })
})

describe("POST /api/backup-now", () => {
  const nowRequest = (token = "Bearer caller-token") =>
    new Request("https://portal.test/api/backup-now", { method: "POST", headers: token ? { authorization: token } : {} })
  const made = { key: "manual/x.zip", bytes: 8_000_000, rows: { people: 2000, registrations: 2000 }, missingFiles: [], seconds: 1.2 }

  it("makes the backup for someone who may, in the manual folder, and answers with what it made", async () => {
    runJob.mockResolvedValue(made)
    const { POST } = await loadBackUpNowRoute()
    const response = await POST(nowRequest())
    expect(await response.json()).toEqual({ ok: true, ...made })
    expect(runJob).toHaveBeenCalledWith(bucket, "https://db.test", "service-key", { folder: "manual/" })
  })

  it("makes nothing for someone with no sign-in or no permission", async () => {
    const { POST } = await loadBackUpNowRoute()
    expect((await POST(nowRequest(""))).status).toBe(401)
    callerRpc.mockResolvedValue({ data: false, error: null })
    expect((await POST(nowRequest())).status).toBe(403)
    expect(runJob).not.toHaveBeenCalled()
  })

  it("tells the person why when the backup fails, instead of saying it worked", async () => {
    runJob.mockRejectedValue(new Error("audit_log: statement timeout"))
    const { POST } = await loadBackUpNowRoute()
    const response = await POST(nowRequest())
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ ok: false, message: "The backup failed: audit_log: statement timeout" })
  })
})

describe("POST /internal/scheduled-backup", () => {
  it("runs the weekly backup with the service key and reports where it was saved", async () => {
    runJob.mockResolvedValue({ key: "weekly/x.zip", missingFiles: [] })
    const { POST } = await loadScheduledRoute()
    const response = await POST()
    expect(await response.json()).toEqual({ ok: true, key: "weekly/x.zip", missingFiles: [] })
    expect(runJob).toHaveBeenCalledWith(bucket, "https://db.test", "service-key", { folder: "weekly/" })
  })

  it("reports a failed backup as a failure instead of pretending, and does nothing without the service key or the bucket", async () => {
    runJob.mockRejectedValue(new Error("staff: permission denied"))
    const { POST } = await loadScheduledRoute()
    expect(await (await POST()).json()).toEqual({ ok: false, message: "staff: permission denied" })
    const noKey = await loadScheduledRoute("")
    expect((await noKey.POST()).status).toBe(501)
    bucketIs.mockReturnValue(null)
    const noBucket = await loadScheduledRoute()
    expect((await noBucket.POST()).status).toBe(501)
  })
})

describe("keeping the internal route closed", () => {
  it("treats the schedule's path, and anything under /internal, as closed to outside requests, and nothing else", () => {
    expect(isInternalOnlyPath(scheduledBackupPath)).toBe(true)
    expect(isInternalOnlyPath("/internal")).toBe(true)
    expect(isInternalOnlyPath("/internal/anything/else")).toBe(true)
    for (const open of ["/", "/account", "/api/health", "/api/backup-copy", "/internalish", "/login"]) expect(isInternalOnlyPath(open), open).toBe(false)
  })
})
