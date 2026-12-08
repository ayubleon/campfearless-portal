// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { RegistrationLookPicker } from "@/components/camp-setup/registration-look-preview"

// The picker in Camp setup's General settings: a Super admin sees a sample of the public registration page in each look and picks one.
afterEach(cleanup)

const useClassicLook = () => screen.getByRole("button", { name: "Use the Classic look for the registration pages" })
const useSoftLook = () => screen.getByRole("button", { name: "Use the Soft look for the registration pages" })

describe("choosing a look for the registration pages", () => {
  it("offers Classic and Soft, with the current one marked", () => {
    render(<RegistrationLookPicker value="soft" disabled={false} onChange={vi.fn()} />)
    expect(useSoftLook().getAttribute("aria-pressed")).toBe("true")
    expect(useClassicLook().getAttribute("aria-pressed")).toBe("false")
  })

  it("passes on the look that was clicked, or chosen with the keyboard", () => {
    const onChange = vi.fn()
    render(<RegistrationLookPicker value="soft" disabled={false} onChange={onChange} />)
    fireEvent.click(useClassicLook())
    fireEvent.keyDown(useClassicLook(), { key: "Enter" })
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(onChange).toHaveBeenCalledWith("classic")
  })

  it("changes nothing for someone who may not change it", () => {
    const onChange = vi.fn()
    render(<RegistrationLookPicker value="soft" disabled onChange={onChange} />)
    fireEvent.click(useClassicLook())
    fireEvent.keyDown(useClassicLook(), { key: " " })
    expect(onChange).not.toHaveBeenCalled()
  })

  it("shows first and last name together, and no age field, as the sample of the page", () => {
    render(<RegistrationLookPicker value="soft" disabled={false} onChange={vi.fn()} />)
    const firstNameRow = screen.getAllByText("First name")[0].closest("label")?.parentElement
    const lastNameRow = screen.getAllByText("Last name")[0].closest("label")?.parentElement
    expect(firstNameRow).toBeTruthy()
    expect(firstNameRow).toBe(lastNameRow)
    expect(screen.queryByText("Age")).toBeNull()
    expect(screen.getAllByText("Complete registration")).toHaveLength(2)
  })
})
