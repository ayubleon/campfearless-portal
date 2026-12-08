import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js"
import { describe, expect, it } from "vitest"

import { signInProblem } from "@/lib/sign-in-error"

const wrong = "Invalid email or password."

describe("what a person is told when signing in is refused", () => {
  it("says the password is wrong only when the service refused the credentials", () => {
    expect(signInProblem(new AuthApiError("Invalid login credentials", 400, "invalid_credentials"), wrong)).toBe(wrong)
  })

  it("treats a refusal with no code as a wrong password, as older services send it", () => {
    expect(signInProblem(new AuthApiError("Invalid login credentials", 400, undefined), wrong)).toBe(wrong)
  })

  it("uses the screen's own wording for a wrong password", () => {
    expect(signInProblem(new AuthApiError("x", 400, "invalid_credentials"), "The current password is wrong.")).toBe("The current password is wrong.")
  })

  it("does not blame the password when the security check failed", () => {
    const message = signInProblem(new AuthApiError("captcha protection: request disallowed", 400, "captcha_failed"), wrong)
    expect(message).toMatch(/security check/)
    expect(message).not.toBe(wrong)
  })

  it("asks the person to wait when there have been too many attempts", () => {
    expect(signInProblem(new AuthApiError("rate limit", 429, "over_request_rate_limit"), wrong)).toMatch(/Too many attempts/)
    expect(signInProblem(new AuthApiError("rate limit", 429, undefined), wrong)).toMatch(/Too many attempts/)
  })

  it("points at the connection when the service could not be reached", () => {
    expect(signInProblem(new AuthRetryableFetchError("Failed to fetch", 0), wrong)).toMatch(/internet connection/)
  })

  it("gives a neutral message for a failure on the service's side", () => {
    const message = signInProblem(new AuthApiError("boom", 500, "unexpected_failure"), wrong)
    expect(message).toMatch(/Please try again/)
    expect(message).not.toBe(wrong)
  })
})
