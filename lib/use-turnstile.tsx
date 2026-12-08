// GENERATED from packages/shared/src/use-turnstile.tsx. Do not edit this copy: change the shared file, then run `node scripts/sync-shared.mjs`.
"use client"

import * as React from "react"

import { turnstileEnabled, turnstileMissingKey, turnstileSiteKey, turnstileUnavailable } from "@/lib/turnstile"

// The Cloudflare Turnstile check on a form or sign-in button, the same in the portal and on the public site. It runs by itself and stays out of
// sight ("interaction-only"); it is shown only when Cloudflare needs the visitor to do something (a tick), and hidden again afterwards. A token
// works once, so `reset()` makes a fresh one after every attempt. The widget draws into whichever node is mounted, so it also works inside
// dialogs that mount their content only when open.
//
// The check can be slow for a few seconds on some devices and networks. Buttons therefore never wait greyed out for it: the form's submit
// calls `waitForToken()`, which answers as soon as the check is done and gives up with "" after a while, so the person sees a
// "Logging in..." or "Registering..." state and then either success or a clear message (`turnstileSlowMessage`), never a button that silently does nothing.
type TurnstileApi = {
  render: (container: HTMLElement, options: Record<string, unknown>) => string
  reset: (widgetId?: string) => void
  remove: (widgetId?: string) => void
}
declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

const scriptSrc = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
const widgetTheme = { portal: "auto", public: "light" } as const

// How long a submit waits for a check that is still running before telling the person to try again.
const tokenWaitMs = 15_000
// When Cloudflare reports an error, the check is restarted this many times (after a short pause) before the person is told. Most errors are a passing network blip.
const automaticRetries = 2
const retryPauseMs = 1_500

export const turnstileSlowMessage = "The security check is taking longer than usual. Please try again in a moment."
const blockerAdvice = "Turn off any content blocker for this page, or try another browser, then reload."

function loadScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.turnstile) {
      resolve()
      return
    }
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${scriptSrc}"]`)
    const script = existing ?? Object.assign(document.createElement("script"), { src: scriptSrc, async: true, defer: true })
    script.addEventListener("load", () => resolve(), { once: true })
    script.addEventListener("error", () => reject(new Error("The security check could not be loaded.")), { once: true })
    if (!existing) document.head.appendChild(script)
  })
}

export function useTurnstile(look: keyof typeof widgetTheme = "portal") {
  const [token, setToken] = React.useState("")
  const [problem, setProblem] = React.useState(turnstileMissingKey ? turnstileUnavailable : "")
  const [interactive, setInteractive] = React.useState(false)
  const [node, setNode] = React.useState<HTMLDivElement | null>(null)
  const widgetId = React.useRef<string | null>(null)
  // The token is also kept outside React state so `waitForToken` can see a token that arrives while it is waiting.
  const latestToken = React.useRef("")
  const waiting = React.useRef(new Set<(token: string) => void>())
  const errorsSoFar = React.useRef(0)

  React.useEffect(() => {
    if (!turnstileEnabled || turnstileMissingKey || !node) return
    let cancelled = false
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    const waitingNow = waiting.current
    const publish = (value: string) => {
      latestToken.current = value
      setToken(value)
      if (value) for (const resolve of waitingNow) resolve(value)
    }
    loadScript()
      .then(() => {
        if (cancelled || !window.turnstile || widgetId.current) return
        widgetId.current = window.turnstile.render(node, {
          sitekey: turnstileSiteKey,
          theme: widgetTheme[look],
          appearance: "interaction-only",
          "before-interactive-callback": () => setInteractive(true),
          "after-interactive-callback": () => setInteractive(false),
          callback: (value: string) => {
            errorsSoFar.current = 0
            publish(value)
            setProblem("")
          },
          "expired-callback": () => publish(""),
          "error-callback": (code: unknown) => {
            publish("")
            if (errorsSoFar.current < automaticRetries) {
              errorsSoFar.current += 1
              retryTimer = setTimeout(() => {
                if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current)
              }, retryPauseMs)
              return
            }
            // The code is shown so a report like "it says it could not run" can be traced to the exact Cloudflare error.
            setProblem(`The security check could not run${typeof code === "string" || typeof code === "number" ? ` (error ${code})` : ""}. ${blockerAdvice}`)
          },
        })
      })
      .catch(() => {
        if (!cancelled) setProblem(`The security check could not load. ${blockerAdvice}`)
      })
    return () => {
      cancelled = true
      clearTimeout(retryTimer)
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current)
      widgetId.current = null
      latestToken.current = ""
      setToken("")
    }
  }, [node, look])

  const reset = React.useCallback(() => {
    latestToken.current = ""
    setToken("")
    if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current)
  }, [])

  // Resolves with a token as soon as there is one, or "" when the check is off, cannot run at all, or is still not done after `tokenWaitMs`.
  const waitForToken = React.useCallback((): Promise<string> => {
    if (!turnstileEnabled || turnstileMissingKey) return Promise.resolve("")
    if (latestToken.current) return Promise.resolve(latestToken.current)
    return new Promise((resolve) => {
      const done = (value: string) => {
        clearTimeout(timer)
        waiting.current.delete(done)
        resolve(value)
      }
      const timer = setTimeout(() => done(""), tokenWaitMs)
      waiting.current.add(done)
    })
  }, [])

  const widget = turnstileEnabled ? (
    <div className={interactive || problem ? "flex flex-col items-center gap-2" : "sr-only"}>
      <div ref={setNode} />
      {problem && (
        <p role="alert" className="text-center text-sm text-destructive">
          {problem}
        </p>
      )}
    </div>
  ) : null

  // `blocked` is set when the check can never pass (the build lost its site key): forms show it instead of "try again in a moment".
  return { enabled: turnstileEnabled, token, reset, waitForToken, widget, blocked: turnstileMissingKey ? turnstileUnavailable : "" }
}
