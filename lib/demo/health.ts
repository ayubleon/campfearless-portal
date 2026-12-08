import type { HealthInputs } from "@/lib/health-report"

// Shown in the demo (no database): a healthy sample, so the page can be seen and tried without touching anything real.
export const sampleHealthInputs = (): HealthInputs => ({
  checkedAt: new Date().toISOString(),
  database: { siteKeyEnabled: true, siteKeySetAt: "2026-11-13T09:00:00Z" },
  publicSite: {
    reachable: true,
    settings: { siteKey: true, turnstileSecret: true, turnstileSiteKey: true },
    pages: [
      { label: "MYF", status: 200 },
      { label: "MYA", status: 200 },
      { label: "Facilitator", status: 200 },
    ],
  },
  portal: { turnstileSiteKey: true, serviceKey: true },
  backups: {
    bucketAttached: true,
    newestAutomaticAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    newestAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
  },
  camps: { lastEndDate: null },
})
