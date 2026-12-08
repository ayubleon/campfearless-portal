// GENERATED from packages/shared/src/popup-glide.ts. Do not edit this copy: change the shared file, then run `node scripts/sync-shared.mjs`.
import { pillSpring } from "@/lib/spring"

// The highlight in the portal's and the public site's menus and Select lists, ObsidianUI's way: one pane that glides from row to row as the pointer or the arrow keys move,
// instead of each row lighting up by itself. The popups come from Radix, which marks the highlighted row with data-highlighted; this watches for that
// mark and moves the pane. It is added to the page once (components/layout/popup-glide.tsx). The look of the pane is in app/globals.css.
const popupSelector = '[data-slot="dropdown-menu-content"], [data-slot="dropdown-menu-sub-content"], [data-slot="select-content"]'
const fadeMs = 120
const colourMs = 200
const rowSelector =
  '[data-slot="dropdown-menu-item"], [data-slot="dropdown-menu-checkbox-item"], [data-slot="dropdown-menu-radio-item"], [data-slot="dropdown-menu-sub-trigger"], [data-slot="select-item"]'
// Radix takes the highlight off a row the moment the pointer leaves it and puts it on the next one a moment later. The pane waits this long before it
// fades out, so moving from row to row is one glide (like the sidebar's pill), and only leaving the list for good makes it fade.
const leaveGraceMs = 80

const prefersReducedMotion = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

const watched = new WeakSet<Element>()

function watch(popup: HTMLElement) {
  if (watched.has(popup)) return
  watched.add(popup)
  let pane: HTMLSpanElement | null = null
  let shown = false
  let hideTimer: number | undefined

  const hide = () => {
    if (pane) pane.style.opacity = "0"
    shown = false
  }

  // Puts the pane on a row, gliding there from the last one. `null` means nothing is highlighted: the pane waits a moment before fading out.
  const show = (row: HTMLElement | null) => {
    window.clearTimeout(hideTimer)
    if (!row) {
      hideTimer = window.setTimeout(hide, leaveGraceMs)
      return
    }
    const host = row.offsetParent
    if (!(host instanceof HTMLElement)) return
    if (!pane) {
      pane = document.createElement("span")
      pane.setAttribute("data-popup-glide", "")
      pane.setAttribute("aria-hidden", "true")
    }
    // A red row (Delete, Cancel) takes the pane too: it glides there like any other row and its colour eases to red (the rule is in app/globals.css).
    pane.toggleAttribute("data-destructive", row.dataset.variant === "destructive")
    // Under the rows, so their text stays on top. Moving it into a different list (a sub-menu's own) is a fresh start, not a glide.
    if (pane.parentElement !== host) {
      host.insertBefore(pane, host.firstChild)
      shown = false
    }
    const glide = shown && !prefersReducedMotion()
    // Visible before anything is measured: a pane that is still transparent when the browser settles its style would fade in from nothing.
    if (!shown) {
      pane.style.transition = "none"
      pane.style.opacity = "1"
    }
    pane.style.transition = glide
      ? `transform ${pillSpring.ms}ms ${pillSpring.easing}, width ${pillSpring.ms}ms ${pillSpring.easing}, height ${pillSpring.ms}ms ${pillSpring.easing}, opacity ${fadeMs}ms ease-out, background-color ${colourMs}ms ease-out`
      : `opacity ${fadeMs}ms ease-out, background-color ${colourMs}ms ease-out`
    pane.style.transform = `translate(${row.offsetLeft}px, ${row.offsetTop}px)`
    pane.style.width = `${row.offsetWidth}px`
    pane.style.height = `${row.offsetHeight}px`
    pane.style.opacity = "1"
    shown = true
  }

  // The keyboard (and a row Radix highlights for any other reason) moves the pane through the highlight mark. A row marked data-no-glide (the portal's look switch, which
  // behaves like tabs: its text lights up and nothing else) never gets the pane.
  const move = () => show(popup.querySelector<HTMLElement>("[data-highlighted]:not([data-no-glide])"))

  // The pointer moves the pane itself, the way the sidebar's pill follows it, instead of waiting for Radix to mark the row: Radix does that a frame or two
  // later, which made the pane trail the cursor.
  popup.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse" || !(event.target instanceof Element)) return
      const row = event.target.closest<HTMLElement>(rowSelector)
      if (row && popup.contains(row) && row.dataset.disabled === undefined) show(row.dataset.noGlide === undefined ? row : null)
    },
    { passive: true }
  )

  new MutationObserver(move).observe(popup, { attributes: true, attributeFilter: ["data-highlighted"], subtree: true })
  move()
}

export function watchPopups(root: ParentNode = document.body) {
  root.querySelectorAll<HTMLElement>(popupSelector).forEach(watch)
}

// Popups are added to the page when they open, straight under <body>; each one is picked up as it appears.
export function startPopupGlide() {
  watchPopups()
  const observer = new MutationObserver((changes) => {
    for (const change of changes) {
      change.addedNodes.forEach((node) => {
        if (!(node instanceof HTMLElement)) return
        if (node.matches(popupSelector)) watch(node)
        watchPopups(node)
      })
    }
  })
  observer.observe(document.body, { childList: true })
  return () => observer.disconnect()
}
