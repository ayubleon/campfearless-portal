// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { addDays } from "date-fns"
import { afterEach, describe, expect, it } from "vitest"

import { campRecord } from "@/lib/camp-data"
import { RestrictedTableMessage } from "@/components/common/restricted-camps-notice"

// What staff read in place of a table while a camp is still waiting for its camp day.
afterEach(cleanup)

const opensInDays = (days: number) => {
  campRecord("MYF").details.campStart = addDays(new Date(), days)
}

describe("the message that replaces a restricted table", () => {
  it("says access comes on camp day, and that the camp opens tomorrow", () => {
    opensInDays(1)
    render(<RestrictedTableMessage camps={["MYF"]} />)
    expect(screen.getByText("Access to the system will be granted on camp day.")).toBeTruthy()
    expect(screen.getByText(/MYF opens tomorrow/)).toBeTruthy()
  })

  it("counts the days when the camp is further off", () => {
    opensInDays(5)
    render(<RestrictedTableMessage camps={["MYF"]} />)
    expect(screen.getByText(/MYF opens in 5 days/)).toBeTruthy()
  })
})
