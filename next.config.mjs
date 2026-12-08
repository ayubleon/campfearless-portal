// Security headers on every page the Worker serves. The Content-Security-Policy lists only the rules that cannot break a page: nothing may frame the
// site, embed plugins, change the base address or send a form elsewhere. It has no script-src yet: Next.js puts inline scripts in each page, so
// limiting scripts needs a per-request nonce, a separate piece of work.
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "X-Frame-Options", value: "DENY" },
]

// A real build needs the database connection. Without it the portal would quietly turn into the demo (made-up campers, a demo sign-in), so the build
// stops and says what is missing. For a demo build on purpose, set ALLOW_DEMO_BUILD=1.
const needsDatabase = (phase) => {
  if (phase !== "phase-production-build" || process.env.ALLOW_DEMO_BUILD === "1") return
  const missing = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"].filter((name) => !process.env[name])
  if (missing.length > 0) throw new Error(`The portal can't be built without ${missing.join(" and ")}: it would turn into the demo. Set them (see .env.example), or set ALLOW_DEMO_BUILD=1 for a demo build.`)
}

/** @type {(phase: string) => import('next').NextConfig} */
const nextConfig = (phase) => {
  needsDatabase(phase)
  return {
    async headers() {
      return [{ source: "/:path*", headers: securityHeaders }]
    },
    // The Waivers screen is now Discounts; an old bookmark or link still lands on it.
    async redirects() {
      return [{ source: "/waivers", destination: "/discounts", permanent: true }]
    },
    images: {
      unoptimized: true,
    },
  }
}

export default nextConfig
