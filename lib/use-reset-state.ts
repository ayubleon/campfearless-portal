import * as React from "react"

// State that starts over from `initial` each time `resetKey` changes to something truthy: a dialog opening (`open`), or a new item to edit.
// It is worked out while rendering, not in an effect, so the dialog never draws one frame of the old values first. Going back to a falsy
// key (the dialog closing) leaves the values alone, so a form doesn't blank out while the dialog is still fading away.
export function useResetState<T>(initial: T, resetKey: unknown): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = React.useState(initial)
  const [seenKey, setSeenKey] = React.useState(resetKey)
  if (!Object.is(seenKey, resetKey)) {
    setSeenKey(resetKey)
    if (resetKey) setValue(initial)
  }
  return [value, setValue]
}
