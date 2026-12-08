// Whether the dashboard's charts and quick summary are folded away, so a person checking campers in sees the check-in first. It is kept on the device, not
// on the server. Until the person chooses, people whose job is check-in (they can check in but are not Super admin: Lead registrars, Registrars and
// any role like them) start folded, and everyone else starts open.
const storageKey = "campfearless-dashboard-charts-folded"
const changeEvent = "campfearless-dashboard-fold-changed"

export const foldedByDefault = (canCheckIn: boolean, superAdmin: boolean) => canCheckIn && !superAdmin

export function readFoldChoice(): "folded" | "open" | null {
  try {
    const stored = localStorage.getItem(storageKey)
    return stored === "folded" || stored === "open" ? stored : null
  } catch {
    return null
  }
}

export function saveFoldChoice(folded: boolean) {
  try {
    localStorage.setItem(storageKey, folded ? "folded" : "open")
  } catch {}
  window.dispatchEvent(new Event(changeEvent))
}

export function subscribeToFoldChoice(onChange: () => void) {
  window.addEventListener("storage", onChange)
  window.addEventListener(changeEvent, onChange)
  return () => {
    window.removeEventListener("storage", onChange)
    window.removeEventListener(changeEvent, onChange)
  }
}
