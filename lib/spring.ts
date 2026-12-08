// GENERATED from packages/shared/src/spring.ts. Do not edit this copy: change the shared file, then run `node scripts/sync-shared.mjs`.
// A spring (stiffness, damping, mass, as in the motion libraries) turned into a CSS easing, so the browser can run it with no library. It is
// sampled into a linear() list; the animation should last `ms` (about four times the spring's time constant, which is when it has settled).
export function springEasing(stiffness: number, damping: number, mass = 1) {
  const omega = Math.sqrt(stiffness / mass)
  const zeta = damping / (2 * Math.sqrt(stiffness * mass))
  const settleSeconds = 4 / (zeta * omega)
  const omegaD = omega * Math.sqrt(Math.max(1 - zeta * zeta, 1e-6))
  const at = (t: number) => 1 - Math.exp(-zeta * omega * t) * (Math.cos(omegaD * t) + ((zeta * omega) / omegaD) * Math.sin(omegaD * t))
  const steps = 28
  const points = Array.from({ length: steps + 1 }, (_, index) => (index === steps ? 1 : Math.round(at((settleSeconds * 1.25 * index) / steps) * 10000) / 10000))
  return { easing: `linear(${points.join(", ")})`, ms: Math.round(settleSeconds * 1.25 * 1000) }
}

// ObsidianUI's spring for rows that change place when a tab filters a table (stiffness 500, damping 40), and the standard easings it uses.
export const rowSpring = springEasing(500, 40)

// ObsidianUI's spring for a pill that moves from one item to another (stiffness 520, damping 38, mass 0.7).
export const pillSpring = springEasing(520, 38, 0.7)
