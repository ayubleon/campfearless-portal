// Asks the portal's server to note roughly where this sign-in is being used from (app/api/session-place), once each time the portal opens.
// It runs in the background and its answer is ignored on purpose: the location is only a hint on the Signed-in devices card, so a failure leaves
// that one line blank rather than interrupting anyone's work.
let noted = false

export function noteSessionPlace(accessToken: string) {
  if (noted) return
  noted = true
  void fetch("/api/session-place", { method: "POST", headers: { Authorization: `Bearer ${accessToken}` } }).catch(() => undefined)
}
