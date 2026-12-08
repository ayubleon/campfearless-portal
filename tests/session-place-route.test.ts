import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The door that notes where a sign-in is used from (migration 0094), called with a stand-in Cloudflare and a stand-in database. What matters:
// the location comes from Cloudflare, never from the browser, and it is saved as the caller with the site key, which the database requires.
const callerRpc = vi.fn()
const createClient = vi.fn()
const cloudflare = vi.hoisted(() => ({ cf: undefined as unknown }))

vi.mock("@supabase/supabase-js", () => ({ createClient }))
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => ({ cf: cloudflare.cf }) }))

const note = (headers: Record<string, string> = { authorization: "Bearer caller-token" }) =>
  new Request("https://portal.test/api/session-place", { method: "POST", headers, body: JSON.stringify({ city: "Paris", country: "FR" }) })

async function load(siteKey = "the-site-key") {
  vi.resetModules()
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.test")
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key")
  vi.stubEnv("SITE_KEY", siteKey)
  return await import("@/app/api/session-place/route")
}

beforeEach(() => {
  callerRpc.mockReset().mockResolvedValue({ data: { ok: true }, error: null })
  createClient.mockReset().mockReturnValue({ rpc: callerRpc })
  cloudflare.cf = { city: "Nairobi", country: "KE" }
  vi.spyOn(console, "error").mockImplementation(() => undefined)
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe("POST /api/session-place", () => {
  it("saves Cloudflare's city and country as the caller, with the site key, ignoring anything the browser sends", async () => {
    const { POST } = await load()
    expect((await POST(note())).status).toBe(200)
    expect(callerRpc).toHaveBeenCalledWith("note_session_place", { city: "Nairobi", country: "KE" })
    const headers = createClient.mock.calls[0][2].global.headers
    expect(headers).toEqual({ Authorization: "Bearer caller-token", "x-site-key": "the-site-key" })
  })

  it("notes nothing when Cloudflare can't place the address", async () => {
    cloudflare.cf = { country: "XX" }
    const { POST } = await load()
    expect((await POST(note())).status).toBe(204)
    expect(callerRpc).not.toHaveBeenCalled()
  })

  it("answers 401 with no sign-in, and 501 when the portal has no site key, saving nothing", async () => {
    expect((await (await load()).POST(note({}))).status).toBe(401)
    expect((await (await load("")).POST(note())).status).toBe(501)
    expect(callerRpc).not.toHaveBeenCalled()
  })

  it("says so when the database refuses or fails", async () => {
    const { POST } = await load()
    callerRpc.mockResolvedValueOnce({ data: { ok: false, reason: "forbidden" }, error: null })
    expect((await POST(note())).status).toBe(403)
    callerRpc.mockResolvedValueOnce({ data: null, error: { message: "down" } })
    expect((await POST(note())).status).toBe(500)
  })
})
