import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The invite door, called with a stand-in database (what the signed-in caller can do) and a stand-in account service (what the service key can do).
// What matters is what happens when a step fails: no email before the database says yes, and no account left behind with no staff record.
const callerRpc = vi.fn()
const inviteUserByEmail = vi.fn()
const deleteUser = vi.fn()
const resetPasswordForEmail = vi.fn()

vi.mock("@supabase/supabase-js", () => ({
  createClient: (_url: string, key: string) =>
    key === "service-key" ? { auth: { resetPasswordForEmail, admin: { inviteUserByEmail, deleteUser } } } : { rpc: callerRpc },
}))

const roleId = "11111111-2222-3333-4444-555555555555"
const goodBody = { email: "New.Person@mavuno.org", roleId, access: "MYF only" }
const invite = (body: unknown, headers: Record<string, string> = { authorization: "Bearer caller-token" }) =>
  new Request("https://portal.test/api/invite", { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) })

async function load(settings: { service?: string } = { service: "service-key" }) {
  vi.resetModules()
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.test")
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key")
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", settings.service ?? "")
  return await import("@/app/api/invite/route")
}

beforeEach(() => {
  callerRpc.mockReset()
  inviteUserByEmail.mockReset()
  deleteUser.mockReset()
  resetPasswordForEmail.mockReset()
  vi.spyOn(console, "error").mockImplementation(() => undefined)
  callerRpc.mockImplementation(async (name: string) => ({ data: { ok: true, existing: false }, error: null, name }))
  inviteUserByEmail.mockResolvedValue({ data: { user: { id: "new-user" } }, error: null })
  deleteUser.mockResolvedValue({ error: null })
  resetPasswordForEmail.mockResolvedValue({ data: {}, error: null })
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe("POST /api/invite", () => {
  it("checks, sends the email, then records the invite, in that order", async () => {
    const { POST } = await load()
    const response = await POST(invite(goodBody))
    expect(response.status).toBe(200)
    expect(callerRpc.mock.calls.map((call) => call[0])).toEqual(["check_invite", "record_invite"])
    expect(callerRpc.mock.calls[0][1]).toMatchObject({ email: "new.person@mavuno.org", role_id: roleId, access: "myf" })
    expect(inviteUserByEmail).toHaveBeenCalledTimes(1)
  })

  it("answers 401 with no sign-in, and does nothing", async () => {
    const { POST } = await load()
    expect((await POST(invite(goodBody, {}))).status).toBe(401)
    expect(callerRpc).not.toHaveBeenCalled()
    expect(inviteUserByEmail).not.toHaveBeenCalled()
  })

  it("answers 501 when the server has no service key", async () => {
    const { POST } = await load({ service: "" })
    expect((await POST(invite(goodBody))).status).toBe(501)
    expect(callerRpc).not.toHaveBeenCalled()
  })

  it("refuses a bad email, a role id that is not an id, or a body that is too large", async () => {
    const { POST } = await load()
    expect((await POST(invite({ ...goodBody, email: "nope" }))).status).toBe(400)
    expect((await POST(invite({ ...goodBody, roleId: "admin" }))).status).toBe(400)
    expect((await POST(invite({ ...goodBody, roleId: undefined }))).status).toBe(400)
    expect((await POST(invite({ ...goodBody, padding: "x".repeat(5000) }))).status).toBe(413)
    expect(inviteUserByEmail).not.toHaveBeenCalled()
  })

  it("sends no email when the database says the caller may not invite", async () => {
    callerRpc.mockResolvedValueOnce({ data: { ok: false, reason: "forbidden" }, error: null })
    const { POST } = await load()
    const response = await POST(invite(goodBody))
    expect(response.status).toBe(403)
    expect(inviteUserByEmail).not.toHaveBeenCalled()
  })

  it("passes on the database's reason when the email is already a staff member", async () => {
    callerRpc.mockResolvedValueOnce({ data: { ok: false, reason: "conflict", message: "That email already belongs to a staff member." }, error: null })
    const { POST } = await load()
    const response = await POST(invite(goodBody))
    expect(response.status).toBe(409)
    expect((await response.json()).message).toBe("That email already belongs to a staff member.")
  })

  it("never shows the database's own error text when the check fails", async () => {
    callerRpc.mockResolvedValueOnce({ data: null, error: { message: "relation staff_secret does not exist" } })
    const { POST } = await load()
    const response = await POST(invite(goodBody))
    expect(response.status).toBe(500)
    expect(JSON.stringify(await response.json())).not.toContain("staff_secret")
    expect(inviteUserByEmail).not.toHaveBeenCalled()
  })

  it("says the email could not be sent, in fixed words, when the email service fails", async () => {
    inviteUserByEmail.mockResolvedValue({ data: { user: null }, error: { message: "Resend key re_secret_123 is invalid" } })
    const { POST } = await load()
    const response = await POST(invite(goodBody))
    const body = await response.json()
    expect(response.status).toBe(502)
    expect(body.message).toMatch(/invite email couldn't be sent/)
    expect(JSON.stringify(body)).not.toContain("re_secret_123")
    expect(callerRpc.mock.calls.map((call) => call[0])).toEqual(["check_invite"])
  })

  it("removes the new account when saving the invite fails, so nobody is left with a login and no staff record", async () => {
    callerRpc.mockResolvedValueOnce({ data: { ok: true, existing: false }, error: null }).mockResolvedValueOnce({ data: { ok: false }, error: null })
    const { POST } = await load()
    const response = await POST(invite(goodBody))
    expect(response.status).toBe(500)
    expect(deleteUser).toHaveBeenCalledWith("new-user")
    expect((await response.json()).message).toMatch(/cancelled/)
  })

  it("keeps the account of someone already pending when saving a repeat invite fails", async () => {
    callerRpc.mockResolvedValueOnce({ data: { ok: true, existing: true }, error: null }).mockResolvedValueOnce({ data: null, error: { message: "boom" } })
    const { POST } = await load()
    await POST(invite(goodBody))
    expect(deleteUser).not.toHaveBeenCalled()
  })

  it("tells the caller to check the account when the clean-up itself fails", async () => {
    callerRpc.mockResolvedValueOnce({ data: { ok: true, existing: false }, error: null }).mockResolvedValueOnce({ data: null, error: { message: "boom" } })
    deleteUser.mockResolvedValue({ error: { message: "cannot delete" } })
    const { POST } = await load()
    const response = await POST(invite(goodBody))
    expect(response.status).toBe(500)
    expect((await response.json()).message).toMatch(/check the account for this email/)
  })

  it("also tells the caller when the clean-up call throws", async () => {
    callerRpc.mockResolvedValueOnce({ data: { ok: true, existing: false }, error: null }).mockResolvedValueOnce({ data: null, error: { message: "boom" } })
    deleteUser.mockRejectedValue(new Error("network"))
    const { POST } = await load()
    expect((await (await POST(invite(goodBody))).json()).message).toMatch(/check the account for this email/)
  })

  // Migration 0067: a removed person invited again still has the login from before.
  describe("someone whose login already exists", () => {
    const returning = { ok: true, existing: true, accountId: "old-user", setUp: true }

    it("sends a choose-a-password email when they had already set up, and records the invite on their login", async () => {
      callerRpc.mockResolvedValueOnce({ data: returning, error: null }).mockResolvedValueOnce({ data: { ok: true }, error: null })
      const { POST } = await load()
      const response = await POST(invite(goodBody))
      expect(response.status).toBe(200)
      expect(inviteUserByEmail).not.toHaveBeenCalled()
      expect(resetPasswordForEmail).toHaveBeenCalledWith("new.person@mavuno.org", { redirectTo: "https://portal.test/set-password" })
      expect(callerRpc.mock.calls[1][1]).toMatchObject({ user_id: "old-user" })
    })

    it("sends a normal invite again when they never opened their first link", async () => {
      callerRpc.mockResolvedValueOnce({ data: { ...returning, setUp: false }, error: null }).mockResolvedValueOnce({ data: { ok: true }, error: null })
      const { POST } = await load()
      expect((await POST(invite(goodBody))).status).toBe(200)
      expect(inviteUserByEmail).toHaveBeenCalledTimes(1)
      expect(resetPasswordForEmail).not.toHaveBeenCalled()
    })

    it("says the email could not be sent, records nothing and keeps their login, when the email fails", async () => {
      callerRpc.mockResolvedValueOnce({ data: returning, error: null })
      resetPasswordForEmail.mockResolvedValue({ data: null, error: { message: "rate limited" } })
      const { POST } = await load()
      const response = await POST(invite(goodBody))
      expect(response.status).toBe(502)
      expect((await response.json()).message).toMatch(/invite email couldn't be sent/)
      expect(callerRpc.mock.calls.map((call) => call[0])).toEqual(["check_invite"])
      expect(deleteUser).not.toHaveBeenCalled()
    })

    it("keeps their login when saving the invite fails", async () => {
      callerRpc.mockResolvedValueOnce({ data: returning, error: null }).mockResolvedValueOnce({ data: null, error: { message: "boom" } })
      const { POST } = await load()
      expect((await POST(invite(goodBody))).status).toBe(500)
      expect(deleteUser).not.toHaveBeenCalled()
    })
  })
})
