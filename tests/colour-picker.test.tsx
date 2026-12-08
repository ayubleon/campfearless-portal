// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ColourPicker } from "@/components/tribes/colour-picker"
import { fillBrowserGaps } from "./radix-helpers"

afterEach(cleanup)

function openPicker(onChange = vi.fn()) {
  fillBrowserGaps()
  render(<ColourPicker name="Lions" colour="#dc2626" onChange={onChange} />)
  const trigger = screen.getByRole("button", { name: "Colour of Lions" })
  fireEvent.pointerDown(trigger, { button: 0, pointerType: "mouse" })
  fireEvent.click(trigger)
  return onChange
}

describe("the colour picker", () => {
  it("shows the current colour's hex code and offers common colours", async () => {
    openPicker()
    expect(((await screen.findByLabelText("Hex colour")) as HTMLInputElement).value).toBe("dc2626")
    expect(screen.getAllByRole("button", { name: /^Use #/ })).toHaveLength(6)
  })

  it("changes the colour when a common colour is chosen", async () => {
    const onChange = openPicker()
    fireEvent.click(await screen.findByRole("button", { name: "Use #2563eb" }))
    expect(onChange).toHaveBeenLastCalledWith("#2563eb")
  })

  it("changes the colour once a whole hex code is typed, and not before", async () => {
    const onChange = openPicker()
    const hex = await screen.findByLabelText("Hex colour")
    fireEvent.change(hex, { target: { value: "0D94" } })
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.change(hex, { target: { value: "0D9488" } })
    expect(onChange).toHaveBeenLastCalledWith("#0d9488")
  })

  it("moves through the shades with the arrow keys", async () => {
    const onChange = openPicker()
    fireEvent.keyDown(await screen.findByRole("group", { name: /Shade/ }), { key: "ArrowLeft" })
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0]).not.toBe("#dc2626")
  })
})
