"use client"

import * as React from "react"
import { pillSpring } from "@/lib/spring"
import { prefersReducedMotion } from "@/lib/use-tab-swap"

const itemSelector = '[data-slot="sidebar-menu-button"]'
const hoverFadeMs = 150

type Box = { x: number; y: number; w: number; h: number }

// Every page builds its own sidebar, so the one for the new page is a fresh element. Where the current page's pill last came to rest is remembered
// here, and the new sidebar starts its pill there and glides to its item: to the eye it is one pill sliding down the list.
let lastActive: Box | null = null
// The glide in flight, so a sidebar rebuilt part-way (the loading screen, then the page) picks it up where it had got to and doesn't restart or jump.
let glide: { from: Box; to: Box; at: number } | null = null
const sameSpot = (a: Box, b: Box) => a.x === b.x && a.y === b.y

// Where an item sits inside the list, measured from the list itself so scrolling and collapsing don't matter.
const boxOf = (item: Element, list: Element): Box => {
  const a = item.getBoundingClientRect()
  const b = list.getBoundingClientRect()
  return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }
}

// Moves a pill to a box. It glides there on a spring, or jumps (no animation) when `glide` is false: the first time it appears, or under reduced motion.
function place(pill: HTMLElement, box: Box, glide: boolean) {
  pill.style.transition =
    glide && !prefersReducedMotion()
      ? `transform ${pillSpring.ms}ms ${pillSpring.easing}, width ${pillSpring.ms}ms ${pillSpring.easing}, height ${pillSpring.ms}ms ${pillSpring.easing}, opacity ${hoverFadeMs}ms ease-out`
      : `opacity ${hoverFadeMs}ms ease-out`
  pill.style.transform = `translate(${box.x}px, ${box.y}px)`
  pill.style.width = `${box.w}px`
  pill.style.height = `${box.h}px`
}

// ObsidianUI's sidebar motion: one highlight that follows the pointer from item to item (and the keyboard focus), and one pill for the current page
// that slides to the new item when the page changes, instead of each item lighting up on its own. Touch skips the hover highlight. The pills sit
// behind the items, so the items only need a clear background (see app-sidebar.tsx). `activeKey` is anything that changes when the page does.
export function SidebarGlide({ activeKey, className, children }: { activeKey: string; className?: string; children: React.ReactNode }) {
  const list = React.useRef<HTMLDivElement>(null)
  const hover = React.useRef<HTMLSpanElement>(null)
  const active = React.useRef<HTMLSpanElement>(null)
  const hoverShown = React.useRef(false)
  const activeShown = React.useRef(false)

  const showHover = (item: Element | null) => {
    const pill = hover.current
    const area = list.current
    if (!pill || !area) return
    if (!item) {
      pill.style.opacity = "0"
      hoverShown.current = false
      return
    }
    // Coming from nothing it appears in place; between items it glides.
    place(pill, boxOf(item, area), hoverShown.current)
    pill.style.opacity = "1"
    hoverShown.current = true
  }

  const placeActive = React.useCallback(() => {
    const pill = active.current
    const area = list.current
    if (!pill || !area) return
    const item = area.querySelector('[data-active="true"]')
    if (!item) {
      pill.style.opacity = "0"
      activeShown.current = false
      return
    }
    // Visible before anything is measured: measuring makes the browser settle the pill's style, and a pill that was still transparent then would fade in.
    pill.style.transition = "none"
    pill.style.opacity = "1"
    const target = boxOf(item, area)
    // On a phone the sidebar is a panel that is built fresh each time it opens, long after the page changed behind it, so the pill the last
    // panel left (at the old page's item) is stale: gliding from there would show the highlight sliding as the panel opens. It simply sits on its item.
    const inPhonePanel = area.closest('[data-mobile="true"]') !== null
    const elapsed = glide && sameSpot(glide.to, target) ? performance.now() - glide.at : Infinity
    const from = inPhonePanel ? null : elapsed < pillSpring.ms ? glide!.from : lastActive && !sameSpot(lastActive, target) ? lastActive : null
    if (from) {
      // Already visible where the last sidebar's pill was (no fade), then the glide; a negative delay skips the part that has already played.
      place(pill, from, false)
      void pill.offsetWidth
      place(pill, target, true)
      if (elapsed < pillSpring.ms) pill.style.transitionDelay = `-${elapsed}ms`
      if (elapsed === Infinity) glide = { from, to: target, at: performance.now() }
    } else place(pill, target, false)
    lastActive = target
    pill.style.opacity = "1"
    activeShown.current = true
  }, [])

  // After every page change, and whenever the list changes size (the sidebar opening, a menu item appearing), the current page's pill goes to its item.
  React.useLayoutEffect(placeActive, [activeKey, placeActive])
  React.useLayoutEffect(() => {
    const area = list.current
    const pill = active.current
    if (!area || !pill || typeof ResizeObserver === "undefined") return
    // The observer reports once when it starts, which would cut short the glide that has just begun.
    let started = false
    const observer = new ResizeObserver(() => {
      if (!started) {
        started = true
        return
      }
      activeShown.current = false
      placeActive()
    })
    observer.observe(area)
    return () => observer.disconnect()
  }, [placeActive])

  return (
    <div
      ref={list}
      className={className}
      onPointerMove={(event) => {
        if (event.pointerType === "mouse") showHover((event.target as Element).closest(itemSelector))
      }}
      onPointerLeave={() => showHover(null)}
      onFocus={(event) => {
        if ((event.target as Element).matches(":focus-visible")) showHover((event.target as Element).closest(itemSelector))
      }}
      onBlur={() => showHover(null)}
    >
      <span ref={hover} aria-hidden="true" className="pointer-events-none absolute top-0 left-0 z-0 rounded-lg bg-foreground/6 opacity-0 dark:bg-white/9" />
      <span
        ref={active}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 z-0 rounded-lg bg-(color:--filter-bg) opacity-0 shadow-(--filter-shadow) dark:bg-input"
      />
      {children}
    </div>
  )
}
