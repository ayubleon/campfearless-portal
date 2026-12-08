import { cn } from "@/lib/utils"

// The Camp Fearless logo with a living flame, used by the campfire easter egg (see easter-eggs.tsx). The logo is one drawing, shown twice: the lower
// part (logs and name) stays still, and the flame above it (the top 35% of the drawing) burns in the brand orange, an outer flame and a brighter core,
// each rippling through its own wavy filter, with a pulsing glow and a few sparks. Reduced motion leaves it still. Same flame as the welcome site.
const mask = "[mask-image:url(/flame-logo-mask.svg)] [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]"
// Each spark is a jagged flake (its own outline), so it reads as a chip of glowing ash rather than a round dot, and it turns a little as it rises.
const sparks = [
  { left: 44, delay: 0, duration: 1.9, drift: -6, shape: "polygon(50% 0, 100% 62%, 70% 100%, 15% 85%, 0 35%)" },
  { left: 52, delay: 0.7, duration: 2.2, drift: 7, shape: "polygon(40% 0, 100% 30%, 60% 100%, 0 70%)" },
  { left: 48, delay: 1.3, duration: 1.7, drift: -3, shape: "polygon(30% 0, 100% 45%, 55% 100%, 0 55%)" },
  { left: 56, delay: 0.3, duration: 2.4, drift: 5, shape: "polygon(20% 10%, 90% 0, 100% 70%, 40% 100%, 0 60%)" },
]

const crackles = [
  { left: 36, top: 40, delay: 0.1, drift: -7 },
  { left: 42, top: 44, delay: 0.5, drift: -3 },
  { left: 48, top: 38, delay: 0.9, drift: 3 },
  { left: 53, top: 45, delay: 1.2, drift: 6 },
  { left: 58, top: 41, delay: 0.3, drift: 8 },
  { left: 64, top: 43, delay: 1.0, drift: 5 },
  { left: 45, top: 47, delay: 0.7, drift: -5 },
  { left: 55, top: 39, delay: 1.4, drift: 4 },
]

// A finale: sparks fly out of the fire in every direction like confetti.
const burst = Array.from({ length: 90 }, (_, i) => {
  const angle = (i / 90) * Math.PI * 2 + (i % 3) * 0.2
  const reach = 160 + ((i * 37) % 260)
  return { dx: Math.round(Math.cos(angle) * reach * 1.3), dy: Math.round(Math.sin(angle) * reach - 40), size: 3 + (i % 5), delay: (i % 9) * 0.05 }
})

const infernos = [
  { x: -22, s: 2.6, delay: 0 },
  { x: 22, s: 2.8, delay: 0.1 },
  { x: -9, s: 3.4, delay: 0.05 },
  { x: 10, s: 3.6, delay: 0.15 },
  { x: 0, s: 4.2, delay: 0.2 },
]

// `surge` makes the fire grow well past the logo and throw sparks, then settle back to normal.
export function FlameLogo({ className, surge = false }: { className?: string; surge?: boolean }) {
  return (
    <div className={cn("relative", className)} role="img" aria-label="Camp Fearless logo">
      <svg width="0" height="0" aria-hidden className="absolute">
        <filter id="flame-wave" x="-30%" y="-20%" width="160%" height="140%">
          <feTurbulence type="turbulence" baseFrequency="0.014 0.05" numOctaves="2" seed="3" result="noise">
            <animate attributeName="baseFrequency" dur="1.8s" repeatCount="indefinite" values="0.014 0.05;0.026 0.075;0.016 0.04;0.014 0.05" />
          </feTurbulence>
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="16" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="flame-wave-core" x="-30%" y="-20%" width="160%" height="140%">
          <feTurbulence type="turbulence" baseFrequency="0.02 0.06" numOctaves="2" seed="9" result="noise">
            <animate attributeName="baseFrequency" dur="1.3s" repeatCount="indefinite" values="0.02 0.06;0.032 0.09;0.02 0.05;0.02 0.06" />
          </feTurbulence>
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="12" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      {/* eslint-disable-next-line @next/next/no-img-element -- an SVG the image component does not resize, drawn inside an animated effect that must not wait for a load */}
      <img src="/flame-logo-white.svg" alt="" className="h-full w-auto [clip-path:inset(35.3%_0_0_0)]" />
      <div className="camp-logs-heat absolute left-[22%] top-[30%] h-[22%] w-[56%] rounded-full bg-attention/25 blur-xl" />
      {/* The logs glow like hot coals and throw a few small crackling sparks. */}
      <div className="absolute inset-0 [clip-path:inset(34%_0_53%_0)]">
        <div className={cn("camp-coals h-full w-full bg-[linear-gradient(to_bottom,var(--attention),color-mix(in_oklab,var(--attention)_70%,white))]", mask)} />
        {crackles.map((spark) => (
          <span
            key={spark.left}
            className="camp-crackle absolute size-[3px] rounded-full bg-attention"
            style={
              { left: `${spark.left}%`, top: `${spark.top}%`, animationDelay: `${spark.delay}s`, "--spark-drift": `${spark.drift}px` } as React.CSSProperties
            }
          />
        ))}
      </div>
      {surge && (
        <>
          <div
            aria-hidden
            className="camp-bloom pointer-events-none absolute left-1/2 top-[8%] size-[260%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--attention)_55%,transparent),transparent)]"
          />
          {infernos.map((f, i) => (
            <div
              key={i}
              aria-hidden
              className="camp-inferno pointer-events-none absolute inset-0 [clip-path:inset(-60%_-40%_64.7%_-40%)]"
              style={{ "--x": `${f.x}%`, "--s": f.s, animationDelay: `${f.delay}s` } as React.CSSProperties}
            >
              <div
                className={cn(
                  "camp-flame h-full w-full bg-[linear-gradient(to_bottom,color-mix(in_oklab,var(--attention)_35%,transparent)_2%,var(--attention)_34%)]",
                  mask
                )}
              />
            </div>
          ))}
        </>
      )}
      <div className={cn("camp-glow absolute left-[30%] top-[6%] h-[26%] w-[40%] rounded-full bg-attention/30 blur-md", surge && "camp-surge-glow")} />
      <div className={cn("absolute inset-0 [clip-path:inset(-45%_-25%_64.7%_-25%)]", surge && "camp-surge")}>
        <div
          className={cn(
            "camp-flame h-full w-full bg-[linear-gradient(to_bottom,color-mix(in_oklab,var(--attention)_45%,transparent)_2%,var(--attention)_34%)]",
            mask
          )}
        />
        <div
          className={cn(
            "camp-flame-core absolute inset-0 bg-[linear-gradient(to_bottom,color-mix(in_oklab,var(--attention)_60%,transparent)_8%,color-mix(in_oklab,var(--attention)_82%,white)_34%)]",
            mask
          )}
        />
        {sparks.map((spark) => (
          <span
            key={spark.left}
            className="camp-spark absolute top-[6%] h-1 w-[3px] bg-attention"
            style={
              {
                left: `${spark.left}%`,
                clipPath: spark.shape,
                animationDelay: `${spark.delay}s`,
                animationDuration: `${spark.duration}s`,
                "--spark-drift": `${spark.drift}px`,
                "--spark-spin": `${spark.drift * 20}deg`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
      {surge && (
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-[20%]">
          {burst.map((b, i) => (
            <span
              key={i}
              className="camp-burst absolute rounded-full bg-attention"
              style={{ width: b.size, height: b.size, animationDelay: `${b.delay}s`, "--dx": `${b.dx}px`, "--dy": `${b.dy}px` } as React.CSSProperties}
            />
          ))}
        </div>
      )}
    </div>
  )
}
