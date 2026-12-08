// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { ChartsFold } from "@/components/dashboard/charts-fold"
import { foldedByDefault } from "@/lib/dashboard-fold"

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe("who starts with the charts folded", () => {
  it("is people who check campers in and are not Super admin", () => {
    expect(foldedByDefault(true, false)).toBe(true)
    expect(foldedByDefault(true, true)).toBe(false)
    expect(foldedByDefault(false, false)).toBe(false)
  })
})

describe("the charts and summary fold", () => {
  const draw = (folded: boolean) =>
    render(
      <ChartsFold foldedByDefault={folded}>
        <p>Gender chart</p>
      </ChartsFold>
    )

  it("shows the charts to someone who starts open and hides them once they fold it", () => {
    draw(false)
    expect(screen.getByText("Gender chart")).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "Charts and summary" }))

    expect(screen.queryByText("Gender chart")).toBeNull()
  })

  it("starts folded for someone whose job is check-in, and opens when they ask", () => {
    draw(true)
    expect(screen.queryByText("Gender chart")).toBeNull()

    fireEvent.click(screen.getByRole("button", { name: "Charts and summary" }))

    expect(screen.getByText("Gender chart")).toBeTruthy()
  })

  it("keeps the actions beside the bar on screen while the charts are folded", () => {
    render(
      <ChartsFold foldedByDefault actions={<button type="button">Refresh</button>}>
        <p>Gender chart</p>
      </ChartsFold>
    )

    expect(screen.queryByText("Gender chart")).toBeNull()
    expect(screen.getByRole("button", { name: "Refresh" })).toBeTruthy()
  })

  it("remembers the person's own choice over the starting state next time", () => {
    draw(true)
    fireEvent.click(screen.getByRole("button", { name: "Charts and summary" }))
    cleanup()

    draw(true)

    expect(screen.getByText("Gender chart")).toBeTruthy()
  })
})
