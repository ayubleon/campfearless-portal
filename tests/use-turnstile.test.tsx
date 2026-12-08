// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// The security check on sign-in. What matters to a person: pressing Log in never does nothing. If the check is still running the form waits for it,
// and if it never finishes the person is told so, in words.
type Options = Record<string, (...args: unknown[]) => void>
let options: Options = {}
const reset = vi.fn()
const remove = vi.fn()

type Check = { waitForToken: () => Promise<string>; token: string; enabled: boolean }
let latest: Check

async function mountCheck(siteKey = "0x4AAAtest") {
  vi.resetModules()
  vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", siteKey)
  const { useTurnstile } = await import("@/lib/use-turnstile")
  function Probe() {
    const check = useTurnstile()
    latest = check
    return <div>{check.widget}</div>
  }
  render(<Probe />)
  // Let the widget script "load" and the widget be drawn.
  await act(async () => {
    await Promise.resolve()
  })
}

beforeEach(() => {
  options = {}
  reset.mockReset()
  remove.mockReset()
  ;(window as unknown as { turnstile: unknown }).turnstile = {
    render: (_node: HTMLElement, given: Options) => {
      options = given
      return "widget-1"
    },
    reset,
    remove,
  }
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllEnvs()
  delete (window as unknown as { turnstile?: unknown }).turnstile
})

describe("waiting for the security check", () => {
  it("answers at once when the check already has a token", async () => {
    await mountCheck()
    act(() => options.callback("token-1"))
    expect(await latest.waitForToken()).toBe("token-1")
  })

  it("waits for a check that is still running and answers as soon as it finishes", async () => {
    await mountCheck()
    const waiting = latest.waitForToken()
    act(() => options.callback("late-token"))
    expect(await waiting).toBe("late-token")
  })

  it("gives up with an empty answer when the check never finishes, so the form can tell the person", async () => {
    vi.useFakeTimers()
    await mountCheck()
    const waiting = latest.waitForToken()
    await vi.advanceTimersByTimeAsync(16_000)
    expect(await waiting).toBe("")
  })

  it("answers with nothing, at once, when the check is switched off", async () => {
    await mountCheck("")
    expect(latest.enabled).toBe(false)
    expect(await latest.waitForToken()).toBe("")
  })
})

describe("when Cloudflare reports an error", () => {
  it("quietly starts the check again first, because most errors are a passing blip", async () => {
    vi.useFakeTimers()
    await mountCheck()
    act(() => options["error-callback"]("300030"))
    await vi.advanceTimersByTimeAsync(2_000)
    expect(reset).toHaveBeenCalledWith("widget-1")
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("tells the person, with Cloudflare's error code, only after the retries have failed", async () => {
    vi.useFakeTimers()
    await mountCheck()
    for (let attempt = 0; attempt < 3; attempt++) {
      act(() => options["error-callback"]("300030"))
      await vi.advanceTimersByTimeAsync(2_000)
    }
    expect(screen.getByRole("alert").textContent).toMatch(/could not run \(error 300030\)/)
  })

  it("clears the problem again when a later check succeeds", async () => {
    vi.useFakeTimers()
    await mountCheck()
    for (let attempt = 0; attempt < 3; attempt++) {
      act(() => options["error-callback"]("300030"))
      await vi.advanceTimersByTimeAsync(2_000)
    }
    await act(async () => options.callback("token-2"))
    expect(screen.queryByRole("alert")).toBeNull()
  })
})
