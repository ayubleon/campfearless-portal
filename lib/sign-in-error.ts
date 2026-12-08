import { isAuthRetryableFetchError, type AuthError } from "@supabase/supabase-js"

const badRequestStatus = 400
const tooManyRequestsStatus = 429

// What to tell someone whose sign-in (or password check, which signs in with the password) was refused. Supabase refuses for several different reasons, and
// calling every one of them "wrong password" sends people to retype a correct password when the real problem is the security check, a busy service or
// their connection. `wrongPassword` is the wording of the screen asking (sign-in, change password and backup each phrase it differently).
export function signInProblem(error: AuthError, wrongPassword: string): string {
  if (isAuthRetryableFetchError(error)) return "We couldn't reach the sign-in service. Check your internet connection and try again."
  if (error.code === "captcha_failed") return "The security check didn't pass. Please try again."
  if (error.code === "over_request_rate_limit" || error.status === tooManyRequestsStatus) return "Too many attempts. Please wait a few minutes and try again."
  // An answer with no code is how an older service words a refused password; every other refusal is not something retyping would fix.
  const refusedPassword = error.code === "invalid_credentials" || (error.code === undefined && error.status === badRequestStatus)
  return refusedPassword ? wrongPassword : "We couldn't sign you in just now. Please try again in a moment."
}
