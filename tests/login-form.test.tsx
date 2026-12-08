// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The sign-in form as a person uses it with the database connected: what they can press, what happens when the portal accepts or refuses them, and what
// they are told when the security check is slow. The portal's own answer (signInWithPassword) is stood in for here; its wording is tested in
// session-sign-in.test.tsx.
const { push, signInWithPassword, check } = vi.hoisted(() => ({
  push: vi.fn(),
  signInWithPassword: vi.fn(),
  check: { enabled: false, token: "", blocked: "", widget: null, reset: vi.fn(), waitForToken: vi.fn() },
}))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }))
vi.mock("next/image", () => ({ default: ({ alt }: { alt: string }) => <img alt={alt} /> }))
vi.mock("@/lib/supabase", () => ({ supabase: {}, liveMode: true }))
vi.mock("@/components/session/session-provider", () => ({ useSession: () => ({ signInAs: vi.fn(), signInWithPassword, live: true }) }))
vi.mock("@/lib/use-turnstile", async (original) => ({ ...(await original<typeof import("@/lib/use-turnstile")>()), useTurnstile: () => check }))
// The form waits a moment before running an action so loading states can be seen; there is nothing to see in a test.
vi.mock("@/lib/api", async (original) => ({ ...(await original<typeof import("@/lib/api")>()), callApi: async (action: () => unknown) => action() }))

import { LoginForm } from "@/components/auth/login-form"
import { turnstileSlowMessage } from "@/lib/use-turnstile"

beforeEach(() => {
  push.mockReset()
  signInWithPassword.mockReset()
  check.enabled = false
  check.waitForToken.mockReset().mockResolvedValue("")
})
afterEach(cleanup)

const fillIn = (email = "sue@mavuno.org", password = "a-long-password") => {
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } })
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } })
}
const logInButton = () => screen.getByRole("button", { name: "Log in" })

describe("the sign-in form", () => {
  it("cannot be submitted until an email and a password are typed", () => {
    render(<LoginForm />)
    expect((logInButton() as HTMLButtonElement).disabled).toBe(true)
    fillIn()
    expect((logInButton() as HTMLButtonElement).disabled).toBe(false)
  })

  it("opens the dashboard when the portal accepts the sign-in", async () => {
    signInWithPassword.mockResolvedValue(null)
    render(<LoginForm />)
    fillIn()
    fireEvent.click(logInButton())
    await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard"))
    expect(signInWithPassword).toHaveBeenCalledWith("sue@mavuno.org", "a-long-password", "")
  })

  it("shows the portal's reason and stays on the page when the sign-in is refused", async () => {
    signInWithPassword.mockResolvedValue("Invalid email or password.")
    render(<LoginForm />)
    fillIn()
    fireEvent.click(logInButton())
    expect((await screen.findByRole("alert")).textContent).toBe("Invalid email or password.")
    expect(push).not.toHaveBeenCalled()
  })

  it("clears the message as soon as the person edits a field", async () => {
    signInWithPassword.mockResolvedValue("Invalid email or password.")
    render(<LoginForm />)
    fillIn()
    fireEvent.click(logInButton())
    await screen.findByRole("alert")
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "another-password" } })
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("says the security check is slow, and does not try to sign in, when the check never finishes", async () => {
    check.enabled = true
    render(<LoginForm />)
    fillIn()
    fireEvent.click(logInButton())
    expect((await screen.findByRole("alert")).textContent).toBe(turnstileSlowMessage)
    expect(signInWithPassword).not.toHaveBeenCalled()
  })

  it("sends the security check's token with the sign-in when the check passes", async () => {
    check.enabled = true
    check.waitForToken.mockResolvedValue("token-123")
    signInWithPassword.mockResolvedValue(null)
    render(<LoginForm />)
    fillIn()
    fireEvent.click(logInButton())
    await waitFor(() => expect(signInWithPassword).toHaveBeenCalledWith("sue@mavuno.org", "a-long-password", "token-123"))
  })

  it("starts a fresh security check after every attempt, because a token works only once", async () => {
    signInWithPassword.mockResolvedValue("Invalid email or password.")
    render(<LoginForm />)
    fillIn()
    fireEvent.click(logInButton())
    await screen.findByRole("alert")
    expect(check.reset).toHaveBeenCalled()
  })
})
