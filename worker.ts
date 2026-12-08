// The portal's Cloudflare Worker: OpenNext's generated worker plus a weekly scheduled job (see "triggers" in wrangler.jsonc). The job asks the portal's own
// internal route to take the automatic backup into the private backup bucket. That route is closed to everyone outside: requests from the internet never reach it.
import openNext from "./.open-next/worker.js"
import { isInternalOnlyPath, scheduledBackupPath } from "./lib/internal-routes"

export * from "./.open-next/worker.js"

// The address only has to look like the portal's; the Worker is calling itself, so nothing is sent over the internet.
const portalOrigin = "https://portal.campfearless.app"

const worker = {
  async fetch(request: Request, env: unknown, ctx: { waitUntil(promise: Promise<unknown>): void }) {
    if (isInternalOnlyPath(new URL(request.url).pathname)) return new Response("Not found", { status: 404 })
    return openNext.fetch(request, env, ctx)
  },
  async scheduled(_controller: unknown, env: unknown, ctx: { waitUntil(promise: Promise<unknown>): void }) {
    const run = openNext.fetch(new Request(`${portalOrigin}${scheduledBackupPath}`, { method: "POST" }), env, ctx).then(async (response: Response) => {
      if (!response.ok) console.error(`The weekly backup failed: ${response.status} ${await response.text()}`)
    })
    ctx.waitUntil(run)
  },
}

export default worker
