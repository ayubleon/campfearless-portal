import { fireEvent, screen } from "@testing-library/react"

// jsdom has no layout engine, so the menus the screens use (Radix selects) need a few browser functions filled in, and they open from the keyboard
// here because that is the one way that needs no real pointer.
export function fillBrowserGaps() {
  const elementPrototype = Element.prototype as unknown as Record<string, unknown>
  elementPrototype.scrollIntoView ??= () => undefined
  elementPrototype.hasPointerCapture ??= () => false
  elementPrototype.releasePointerCapture ??= () => undefined
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

export async function chooseFromSelect(trigger: HTMLElement, optionName: string) {
  fireEvent.keyDown(trigger, { key: "Enter" })
  fireEvent.click(await screen.findByRole("option", { name: optionName }))
}
