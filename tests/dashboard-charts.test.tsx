// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { fillBrowserGaps } from "./radix-helpers"

import { DonutCard, GenderDonutCard } from "@/components/dashboard/dashboard-charts"

// The two round charts on the dashboard. The picture itself needs a real screen to draw, so these check what a person can read: the title, the number in
// the middle, the figures in the key under it, and that the gender chart switches between campers on site and everyone registered.
const stats = { male: 4, female: 6, present: 10, registeredMale: 20, registeredFemale: 30, registered: 50 }

beforeEach(() => {
  fillBrowserGaps()
})

afterEach(cleanup)

describe("the gender chart", () => {
  it("starts with the campers who are checked in", () => {
    render(<GenderDonutCard stats={stats} />)
    expect(screen.getByText("Checked-in campers by gender")).toBeTruthy()
    expect(screen.getByText("10")).toBeTruthy()
    expect(screen.getByText("Present")).toBeTruthy()
    expect(screen.getByText("Male: 4")).toBeTruthy()
    expect(screen.getByText("Female: 6")).toBeTruthy()
  })

  it("switches to everyone registered and back", () => {
    render(<GenderDonutCard stats={stats} />)
    const toggle = screen.getByRole("switch", { name: "Show registered campers by gender instead of checked-in campers" })
    fireEvent.click(toggle)
    expect(screen.getByText("Registered campers by gender")).toBeTruthy()
    expect(screen.getByText("50")).toBeTruthy()
    expect(screen.getByText("Registered")).toBeTruthy()
    expect(screen.getByText("Male: 20")).toBeTruthy()
    expect(screen.getByText("Female: 30")).toBeTruthy()
    fireEvent.click(toggle)
    expect(screen.getByText("Checked-in campers by gender")).toBeTruthy()
  })

  it("keeps the chosen view when the screen is rebuilt after a refresh", () => {
    const { unmount } = render(<GenderDonutCard stats={stats} />)
    fireEvent.click(screen.getByRole("switch"))
    unmount()
    render(<GenderDonutCard stats={stats} />)
    expect(screen.getByText("Registered campers by gender")).toBeTruthy()
    fireEvent.click(screen.getByRole("switch"))
  })

  it("still reads clearly before anyone has checked in", () => {
    render(<GenderDonutCard stats={{ ...stats, male: 0, female: 0, present: 0 }} />)
    expect(screen.getByText("0")).toBeTruthy()
    expect(screen.getByText("Male: 0")).toBeTruthy()
    expect(screen.getByText("Female: 0")).toBeTruthy()
  })
})

describe("a round chart in general", () => {
  it("shows its title, description, centre figure and a key with every value", () => {
    render(
      <DonutCard
        title="Campers by camp"
        description="MYF and MYA."
        data={[
          { name: "MYF", value: 7 },
          { name: "MYA", value: 3 },
        ]}
        centerValue="10"
        centerLabel="Total"
        labels={["MYF:", "MYA:"]}
      />
    )
    expect(screen.getByText("Campers by camp")).toBeTruthy()
    expect(screen.getByText("MYF and MYA.")).toBeTruthy()
    expect(screen.getByText("10")).toBeTruthy()
    expect(screen.getByText("MYF: 7")).toBeTruthy()
    expect(screen.getByText("MYA: 3")).toBeTruthy()
  })

  it("shows the control it is given beside the title", () => {
    render(
      <DonutCard
        title="T"
        description="D"
        data={[{ name: "A", value: 1 }]}
        centerValue="1"
        centerLabel="L"
        labels={["A:"]}
        action={<button type="button">Change view</button>}
      />
    )
    expect(screen.getByRole("button", { name: "Change view" })).toBeTruthy()
  })
})
