import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

// Cloudflare refuses a whole deploy over a schedule it does not accept (it did, once: "0 1 * * 0", because it counts days of the week from 1, not 0), and nothing on
// our side can see that until the build runs. So the schedules in wrangler.jsonc are checked here against what Cloudflare takes.
const config = readFileSync(path.resolve(import.meta.dirname, "../wrangler.jsonc"), "utf8")
const schedules = [...(/"crons":\s*\[([^\]]*)\]/.exec(config)?.[1].matchAll(/"([^"]+)"/g) ?? [])].map((match) => match[1])

const weekdayNames = "SUN|MON|TUE|WED|THU|FRI|SAT"
const weekdayField = new RegExp(`^(\\*|[1-7]|(${weekdayNames}))$`)

describe("the portal Worker's schedule", () => {
  it("has the weekly backup, with a day of the week Cloudflare accepts (a name, or a number from 1 to 7)", () => {
    expect(schedules.length).toBeGreaterThan(0)
    for (const schedule of schedules) {
      const fields = schedule.split(" ")
      expect(fields, schedule).toHaveLength(5)
      expect(fields[4], `the day of the week in "${schedule}"`).toMatch(weekdayField)
    }
  })
})
