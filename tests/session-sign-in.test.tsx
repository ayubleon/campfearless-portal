// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react"
import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// What the portal does between "the person pressed Log in" and "the portal opens": the sign-in itself, then reading who they are and what they may do.
// Each way it can go wrong must end with a clear answer and never with a half-open portal. Supabase and the database are stood in for.
const { auth, rpc, hydrate } = vi.hoisted(() => ({
  auth: { getSession: vi.fn(), signInWithPassword: vi.fn(), signOut: vi.fn(), onAuthStateChange: vi.fn() },
  rpc: vi.fn(),
  hydrate: vi.fn(),
}))
vi.mock("next/navigation", () => ({ usePathname: () => "/login", useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }))
vi.mock("@/lib/supabase", () => ({ liveMode: true, supabase: { auth, storage: { from: () => ({ createSignedUrl: async () => ({ data: null }) }) } } }))
vi.mock("@/lib/api", async (original) => ({ ...(await original<typeof import("@/lib/api")>()), rpcCall: (fn: string, args?: object) => rpc(fn, args ?? {}) }))
vi.mock("@/lib/hydrate", () => ({ hydrateFromServer: hydrate }))

import { SessionProvider, useSession } from "@/components/session/session-provider"

const profile = {
  id: "user-1",
  firstName: "Sue",
  lastName: "Super",
  email: "sue@mavuno.org",
  phone: "0700000000",
  role: "Super admin",
  roleId: "role-1",
  campAccess: "both",
  photoPath: null,
  permissions: ["view-payments"],
}
const wrongPassword = "Invalid email or password."
const signedOut = { data: { session: null } }
const signedIn = { data: { session: { access_token: "token" } } }

let session: ReturnType<typeof useSession>
function Probe() {
  session = useSession()
  return <p>The portal is open</p>
}

async function openPortal() {
  render(
    <SessionProvider>
      <Probe />
    </SessionProvider>
  )
  await act(async () => {
    await Promise.resolve()
  })
}
const signIn = async () => {
  let answer: string | null = "not answered"
  await act(async () => {
    answer = await session.signInWithPassword("sue@mavuno.org", "a-long-password", "token")
  })
  return answer
}

beforeEach(() => {
  auth.getSession.mockReset().mockResolvedValueOnce(signedOut).mockResolvedValue(signedIn)
  auth.signInWithPassword.mockReset().mockResolvedValue({ error: null })
  auth.signOut.mockReset().mockResolvedValue({})
  auth.onAuthStateChange.mockReset().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } })
  rpc.mockReset().mockResolvedValue({ data: profile, error: null })
  hydrate.mockReset().mockResolvedValue(undefined)
  vi.spyOn(console, "error").mockImplementation(() => undefined)
})
afterEach(cleanup)

describe("signing in to the portal", () => {
  it("signs the person in and loads their data when everything works", async () => {
    await openPortal()
    expect(await signIn()).toBeNull()
    expect(hydrate).toHaveBeenCalledWith(undefined, expect.objectContaining({ owner: "user-1" }))
    expect(screen.getByText("The portal is open")).toBeTruthy()
  })

  it("says the password is wrong only when the service refused the credentials", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: new AuthApiError("Invalid login credentials", 400, "invalid_credentials") })
    await openPortal()
    expect(await signIn()).toBe(wrongPassword)
    expect(rpc).not.toHaveBeenCalled()
  })

  it("does not blame the password when the security check failed", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: new AuthApiError("captcha protection", 400, "captcha_failed") })
    await openPortal()
    const answer = await signIn()
    expect(answer).toMatch(/security check/)
    expect(answer).not.toBe(wrongPassword)
  })

  it("points at the connection when the sign-in service cannot be reached", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: new AuthRetryableFetchError("Failed to fetch", 0) })
    await openPortal()
    expect(await signIn()).toMatch(/internet connection/)
  })

  it("turns away an account that is not active, and signs it out again", async () => {
    rpc.mockResolvedValue({ data: null, error: null })
    await openPortal()
    expect(await signIn()).toBe("This account isn't active. Ask your camp administrator.")
    expect(auth.signOut).toHaveBeenCalled()
    expect(hydrate).not.toHaveBeenCalled()
  })

  it("does not open the portal when the profile comes back in a shape the portal does not expect", async () => {
    rpc.mockResolvedValue({ data: { ...profile, permissions: "everything" }, error: null })
    await openPortal()
    expect(await signIn()).toMatch(/couldn't load the portal/)
    expect(hydrate).not.toHaveBeenCalled()
    expect(screen.getByText("We couldn't load the portal")).toBeTruthy()
    expect(screen.queryByText("The portal is open")).toBeNull()
  })

  it("does not open the portal on half the data when reading the records fails", async () => {
    hydrate.mockRejectedValue(new Error("Failed to fetch"))
    await openPortal()
    expect(await signIn()).toMatch(/couldn't load the portal/)
    expect(screen.getByText("We couldn't load the portal")).toBeTruthy()
  })
})
