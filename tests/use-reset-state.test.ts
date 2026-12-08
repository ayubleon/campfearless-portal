// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { useResetState } from "@/lib/use-reset-state"

describe("a dialog's form values", () => {
  it("start over each time the dialog opens", () => {
    const { result, rerender } = renderHook(({ open }) => useResetState("", open), { initialProps: { open: true } })
    act(() => result.current[1]("typed"))
    expect(result.current[0]).toBe("typed")
    rerender({ open: false })
    rerender({ open: true })
    expect(result.current[0]).toBe("")
  })

  it("stay as they are while the dialog is closing", () => {
    const { result, rerender } = renderHook(({ open }) => useResetState("", open), { initialProps: { open: true } })
    act(() => result.current[1]("typed"))
    rerender({ open: false })
    expect(result.current[0]).toBe("typed")
  })

  it("start over for a different item, with that item's values", () => {
    const first = { name: "Alpha" }
    const second = { name: "Beta" }
    const { result, rerender } = renderHook(({ item }) => useResetState(item.name, item), { initialProps: { item: first } })
    act(() => result.current[1]("edited"))
    rerender({ item: second })
    expect(result.current[0]).toBe("Beta")
  })
})
