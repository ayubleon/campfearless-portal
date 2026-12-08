// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { CollapsibleCard } from "@/components/system-health/collapsible-card"

afterEach(cleanup)

const card = (defaultOpen: boolean) => (
  <CollapsibleCard title="Automated checks" description="What was found." summary="6 working" defaultOpen={defaultOpen}>
    <p>Database connected</p>
  </CollapsibleCard>
)

describe("collapsible card", () => {
  it("opens and folds when the heading is pressed", () => {
    render(card(true))
    expect(screen.getByText("Database connected")).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: /Automated checks/ }))
    expect(screen.queryByText("Database connected")).toBeNull()

    fireEvent.click(screen.getByRole("button", { name: /Automated checks/ }))
    expect(screen.getByText("Database connected")).toBeTruthy()
  })

  it("starts folded when asked, and tells the reader how things stand through the summary", () => {
    render(card(false))
    expect(screen.queryByText("Database connected")).toBeNull()
    expect(screen.getByRole("button", { name: /Automated checks/ }).getAttribute("aria-expanded")).toBe("false")
    expect(screen.getByText("6 working")).toBeTruthy()
  })
})
