import * as React from "react"

// The current page of a list shown a page at a time, going back to page 1 whenever `resetKey` changes (the search, filters, sort or page
// size). The reset is worked out while rendering, not in an effect: an effect would draw the old page once before it jumped back to 1.
export function usePage(resetKey: string): [page: number, setPage: (page: number) => void] {
  const [state, setState] = React.useState({ page: 1, resetKey })
  const page = state.resetKey === resetKey ? state.page : 1
  const setPage = React.useCallback((next: number) => setState({ page: next, resetKey }), [resetKey])
  return [page, setPage]
}
