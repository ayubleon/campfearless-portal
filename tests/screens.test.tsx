// @vitest-environment jsdom
import * as React from "react"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

// Smoke tests: each of these screens draws without crashing and shows its main words and buttons. They catch a broken import, a missing provider or
// a typo in a screen long before anyone opens it. The data-heavy screens are covered by the rule tests next to them.
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import GlobalError from "@/app/global-error"
import Error from "@/app/error"
import NotFound from "@/app/not-found"
import { SessionLoadFailed, SessionLoading } from "@/components/session/session-screens"

afterEach(cleanup)

describe("session screens", () => {
  it("shows the Mavuno mark with the camp's name under it while loading", () => {
    render(<SessionLoading />)
    const words = [...screen.getByLabelText("Loading the portal").querySelectorAll("p span")].map((word) => word.textContent)
    expect(words).toEqual(["MAVUNO", "CAMP", "FEARLESS"])
  })

  it("offers Try again and Log out when the data could not be loaded", () => {
    const retry = vi.fn(),
      out = vi.fn()
    render(<SessionLoadFailed onRetry={retry} onSignOut={out} />)
    expect(screen.getByText("We couldn't load the portal")).toBeTruthy()
    fireEvent.click(screen.getByText("Try again"))
    fireEvent.click(screen.getByText("Log out"))
    expect(retry).toHaveBeenCalledTimes(1)
    expect(out).toHaveBeenCalledTimes(1)
  })
})

describe("error pages", () => {
  it("not-found points back to the dashboard", () => {
    render(<NotFound />)
    expect(screen.getByText("Go to dashboard")).toBeTruthy()
  })

  it("an error page logs the cause and can try again", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined)
    const reset = vi.fn()
    render(<Error error={new globalThis.Error("boom")} reset={reset} />)
    fireEvent.click(screen.getByText("Try again"))
    expect(reset).toHaveBeenCalled()
    expect(log).toHaveBeenCalled()
    log.mockRestore()
  })

  it("the last-resort error page draws on its own", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined)
    render(<GlobalError error={new globalThis.Error("boom")} reset={() => undefined} />)
    expect(screen.getAllByText(/went wrong/i).length).toBeGreaterThan(0)
    log.mockRestore()
  })
})
