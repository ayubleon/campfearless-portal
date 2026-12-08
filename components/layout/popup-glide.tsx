"use client"

import * as React from "react"
import { startPopupGlide } from "@/lib/popup-glide"

// Starts the gliding highlight in every menu and filter list (see lib/popup-glide.ts). It shows nothing itself.
export function PopupGlide() {
  React.useEffect(() => startPopupGlide(), [])
  return null
}
