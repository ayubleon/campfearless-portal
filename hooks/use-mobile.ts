import * as React from "react"

const MOBILE_BREAKPOINT = 768
const MOBILE_QUERY = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`

function subscribeToMobileQuery(onChange: () => void) {
  const mql = window.matchMedia(MOBILE_QUERY)
  mql.addEventListener("change", onChange)
  return () => mql.removeEventListener("change", onChange)
}
const readIsMobile = () => window.matchMedia(MOBILE_QUERY).matches
const serverIsMobile = () => false

export function useIsMobile() {
  return React.useSyncExternalStore(subscribeToMobileQuery, readIsMobile, serverIsMobile)
}
