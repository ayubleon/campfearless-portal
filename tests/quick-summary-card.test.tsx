// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { QuickSummary } from "@/components/dashboard/quick-summary-card"
import { TooltipProvider } from "@/ui/tooltip"
import { makeCamper, makeFacilitator } from "./fixtures"

const records = {
  campers: [makeCamper({ id: "1", camp: "MYF", status: "Checked in" })],
  facilitators: [makeFacilitator({ id: "f1", camp: "MYF", status: "Checked in" })],
}

afterEach(cleanup)

describe("Quick summary card on the dashboard", () => {
  it("leads with everyone on site, then campers, facilitators and baptism requests", () => {
    render(
      <TooltipProvider>
        <QuickSummary scope="all" editionId="e1" editionName="December 2026" source={{ records, openIds: ["e1"] }} />
      </TooltipProvider>
    )

    const expected = [
      "Total campers and facilitators on site",
      "Total registered campers",
      "Campers checked in",
      "Pending arrivals",
      "Registered facilitators",
      "Facilitators checked in",
      "Pending facilitators arrival",
      "Baptism requests",
    ]
    const labels = screen.getAllByText((text) => expected.includes(text)).map((label) => label.textContent)
    expect(labels).toEqual(expected)
  })
})
