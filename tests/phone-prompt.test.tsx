// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { fillBrowserGaps } from "./radix-helpers"
import { PhonePrompt } from "@/components/dashboard/phone-prompt"

// "Does the camper have a phone?": one camper answers with one tap, several answer one by one before they are checked in. It reports who handed a phone in.
const aaron = { id: "c1", name: "Aaron Kamau" }
const brenda = { id: "c2", name: "Brenda Achieng" }

const open = (campers: { id: string; name: string }[]) => {
  fillBrowserGaps()
  const onAnswer = vi.fn()
  const onCancel = vi.fn()
  render(<PhonePrompt campers={campers} pending={false} onAnswer={onAnswer} onCancel={onCancel} />)
  return { onAnswer, onCancel }
}

afterEach(cleanup)

describe("asking about one camper", () => {
  it("names the camper, and Yes asks what they handed in before reporting their id and list", () => {
    const { onAnswer } = open([aaron])

    expect(screen.getByText("Aaron Kamau")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Yes" }))
    expect(onAnswer).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText("Items handed in"), { target: { value: "Iphone 16\nWhite cable" } })
    fireEvent.click(screen.getByRole("button", { name: "Check in" }))

    expect(onAnswer).toHaveBeenCalledWith(["c1"], { c1: "Iphone 16\nWhite cable" })
  })

  it("goes back to the question from the list", () => {
    open([aaron])
    fireEvent.click(screen.getByRole("button", { name: "Yes" }))
    fireEvent.click(screen.getByRole("button", { name: "Back" }))
    expect(screen.getByText("Does the camper have a phone?")).toBeTruthy()
  })

  it("reports No as nobody", () => {
    const { onAnswer } = open([aaron])

    fireEvent.click(screen.getByRole("button", { name: "No" }))

    expect(onAnswer).toHaveBeenCalledWith([])
  })

  it("lets staff cancel without answering", () => {
    const { onAnswer, onCancel } = open([aaron])

    fireEvent.click(screen.getByRole("button", { name: "Close phone question" }))

    expect(onCancel).toHaveBeenCalled()
    expect(onAnswer).not.toHaveBeenCalled()
  })
})

describe("asking about several campers checked in together", () => {
  it("won't check anyone in until every camper is answered, then reports only those who said Yes", () => {
    const { onAnswer } = open([aaron, brenda])
    const checkIn = screen.getByRole("button", { name: "Check in" })
    expect(checkIn.hasAttribute("disabled")).toBe(true)

    const [aaronYes] = screen.getAllByRole("button", { name: "Yes" })
    const [, brendaNo] = screen.getAllByRole("button", { name: "No" })
    fireEvent.click(aaronYes)
    expect(checkIn.hasAttribute("disabled")).toBe(true)
    fireEvent.click(brendaNo)
    expect(checkIn.hasAttribute("disabled")).toBe(false)
    fireEvent.click(checkIn)

    expect(onAnswer).toHaveBeenCalledWith(["c1"])
  })
})
