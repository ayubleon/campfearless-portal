// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { usePage } from "@/lib/use-page"

describe("the page of a list", () => {
  it("starts on page 1 and moves when told to", () => {
    const { result } = renderHook(({ key }) => usePage(key), { initialProps: { key: "a" } })
    expect(result.current[0]).toBe(1)
    act(() => result.current[1](3))
    expect(result.current[0]).toBe(3)
  })

  it("goes back to page 1 when the search or filters change", () => {
    const { result, rerender } = renderHook(({ key }) => usePage(key), { initialProps: { key: "a" } })
    act(() => result.current[1](3))
    rerender({ key: "b" })
    expect(result.current[0]).toBe(1)
  })

  it("keeps the page chosen after a change, and keeps it while nothing changes", () => {
    const { result, rerender } = renderHook(({ key }) => usePage(key), { initialProps: { key: "a" } })
    rerender({ key: "b" })
    act(() => result.current[1](2))
    rerender({ key: "b" })
    expect(result.current[0]).toBe(2)
  })
})
