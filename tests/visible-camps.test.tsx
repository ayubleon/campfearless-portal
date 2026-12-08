// @vitest-environment jsdom
import { renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

// Which camps a Reports filter offers: only the ones the signed-in person may see (migration 0053 enforces the same rule on the server).
const session = vi.hoisted(() => ({ visible: ["MYF", "MYA"] as string[] }))
vi.mock("@/components/session/session-provider", () => ({
  useSession: () => ({ canSeeCamp: (camp: string) => session.visible.includes(camp), userId: session.visible.join() }),
}))

import { useVisibleCamps } from "@/components/reports/report-filters"

describe("the camps a report filter offers", () => {
  it("offers both camps, and Both for facilitators, to someone who runs both", () => {
    session.visible = ["MYF", "MYA"]
    const { result } = renderHook(() => useVisibleCamps())
    expect(result.current.camperCamps).toEqual(["MYF", "MYA"])
    expect(result.current.facilitatorCamps).toEqual(["MYF", "MYA", "Both"])
  })

  it("offers only their own camp to someone who runs one", () => {
    session.visible = ["MYA"]
    const { result } = renderHook(() => useVisibleCamps())
    expect(result.current.camperCamps).toEqual(["MYA"])
    expect(result.current.facilitatorCamps).toEqual(["MYA", "Both"])
  })
})
