// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { watchPopups } from "@/lib/popup-glide"

// The highlight pane in menus and filter lists glides from row to row. Radix takes the highlight off a row the moment the pointer leaves it and puts it on
// the next one a moment later, so the pane must not treat that gap as "nothing highlighted" or every move would jump instead of glide.
const flush = () => new Promise<void>((resolve) => queueMicrotask(resolve))

function popupWithRows() {
  const popup = document.createElement("div")
  popup.setAttribute("data-slot", "dropdown-menu-content")
  const rows = ["All camps", "MYF", "MYA"].map((name, index) => {
    const row = document.createElement("div")
    row.setAttribute("data-slot", "dropdown-menu-checkbox-item")
    row.textContent = name
    // jsdom has no layout: give each row a place and make the popup its container.
    Object.defineProperties(row, {
      offsetParent: { value: popup },
      offsetLeft: { value: 0 },
      offsetTop: { value: index * 20 },
      offsetWidth: { value: 100 },
      offsetHeight: { value: 20 },
    })
    popup.append(row)
    return row
  })
  document.body.append(popup)
  watchPopups()
  return { popup, rows }
}

const pane = (popup: HTMLElement) => popup.querySelector<HTMLElement>("[data-popup-glide]")!
const highlight = async (row: HTMLElement | null, from?: HTMLElement) => {
  from?.removeAttribute("data-highlighted")
  row?.setAttribute("data-highlighted", "")
  await flush()
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ""
})

describe("the highlight pane in popups", () => {
  it("appears on the first highlighted row without gliding in", async () => {
    const { popup, rows } = popupWithRows()
    await highlight(rows[0])
    expect(pane(popup).style.transform).toMatch(/^translate\(0px/)
    expect(pane(popup).style.transition).not.toContain("transform")
  })

  it("glides to the next row even though the highlight is off for a moment in between", async () => {
    const { popup, rows } = popupWithRows()
    await highlight(rows[0])
    await highlight(null, rows[0])
    vi.advanceTimersByTime(20) // Radix puts the highlight on the next row a moment after taking it off the last
    await highlight(rows[2])
    expect(pane(popup).style.transform).toBe("translate(0px, 40px)")
    expect(pane(popup).style.transition).toContain("transform")
    expect(pane(popup).style.opacity).toBe("1")
  })

  it("fades out once the pointer has left the list for good, and appears in place when it comes back", async () => {
    const { popup, rows } = popupWithRows()
    await highlight(rows[1])
    await highlight(null, rows[1])
    vi.advanceTimersByTime(200)
    expect(pane(popup).style.opacity).toBe("0")
    await highlight(rows[2])
    expect(pane(popup).style.transition).not.toContain("transform")
    expect(pane(popup).style.opacity).toBe("1")
  })

  it("follows the pointer at once, without waiting for the menu to mark the row", async () => {
    const { popup, rows } = popupWithRows()
    await highlight(rows[0])
    const move = new MouseEvent("pointermove", { bubbles: true })
    Object.defineProperty(move, "pointerType", { value: "mouse" })
    rows[2].dispatchEvent(move) // no data-highlighted anywhere yet
    expect(pane(popup).style.transform).toBe("translate(0px, 40px)")
    expect(pane(popup).style.transition).toContain("transform")
  })

  it("ignores a row that is switched off", async () => {
    const { popup, rows } = popupWithRows()
    await highlight(rows[0])
    rows[1].setAttribute("data-disabled", "")
    const move = new MouseEvent("pointermove", { bubbles: true })
    Object.defineProperty(move, "pointerType", { value: "mouse" })
    rows[1].dispatchEvent(move)
    expect(pane(popup).style.transform).toMatch(/^translate\(0px/)
    expect(pane(popup).style.transform).not.toContain("20px")
  })
})
