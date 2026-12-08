// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { CampLabel } from "@/components/common/camp-label"

afterEach(cleanup)

describe("the camp label", () => {
  it("shows the camp, and is read out as a camp rather than as a bare code", () => {
    render(<CampLabel camp="MYF" />)

    expect(screen.getByLabelText("MYF camp").textContent).toBe("MYF")
  })

  it("shows Both for a facilitator serving both camps", () => {
    render(<CampLabel camp="Both" />)

    expect(screen.getByLabelText("Both camp").textContent).toBe("Both")
  })
})
