// Registration milestones celebrated on the dashboard. Each person sees each one once per edition, on their own device (nothing is saved on the
// server). If someone opens the dashboard for the first time after several were passed, only the highest is shown, and the ones below it count as seen.
export const milestones = [100, 300, 500, 1000] as const

export const milestoneLines: Record<number, { before: string; word: string; after: string }> = {
  100: { before: "Triple digits! The", word: "fire", after: "is lit." },
  300: { before: "Somebody add more", word: "logs", after: "!" },
  500: { before: "Okay, now it's a", word: "bonfire", after: "." },
  1000: { before: "This is no longer a campfire, it's a", word: "wildfire", after: "!" },
}

export const pendingMilestone = (total: number, seen: readonly number[]): number | null => {
  const reached = milestones.filter((milestone) => milestone <= total)
  const latest = reached[reached.length - 1]
  return latest !== undefined && !seen.includes(latest) ? latest : null
}

// Every milestone up to the total is marked seen, so the lower ones never show later.
export const markedSeen = (total: number, seen: readonly number[]): number[] => [...new Set([...seen, ...milestones.filter((milestone) => milestone <= total)])]

const keyFor = (editionId: string) => `campfearless-milestones-${editionId}`

export function loadSeen(editionId: string): number[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(keyFor(editionId)) ?? "[]")
    return Array.isArray(parsed) ? parsed.filter((value): value is number => typeof value === "number") : []
  } catch {
    return []
  }
}

export function saveSeen(editionId: string, seen: number[]) {
  try {
    localStorage.setItem(keyFor(editionId), JSON.stringify(seen))
  } catch {}
}
