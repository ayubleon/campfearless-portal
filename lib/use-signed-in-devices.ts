"use client"

import * as React from "react"

import { toast } from "sonner"

import { rpcCall, rpcOk } from "@/lib/api"
import { expectShape, mySessionsShape } from "@/lib/answer-shapes"
import { demoDevices, type SignedInDevice } from "@/lib/devices"
import { liveMode, supabase } from "@/lib/supabase"

type Answer = {
  ok: boolean
  sessions: { id: string; userAgent: string; ip: string; city: string; country: string; signedInAt: string; lastActiveAt: string; current: boolean }[]
}
type DevicesState = { devices: SignedInDevice[] | null; failed: boolean }

// Reads the devices the signed-in person is signed in on (my_sessions). `devices` is null while loading; `failed` is true when the read went
// wrong, and `retry` reads again. `signOutOthers` ends every sign-in except this one.
// The demo devices carry times worked out from "now", which the server and the browser would each work out differently, so they are only
// shown once the page is running in the browser (the server draws the loading rows).
const noSubscription = () => () => {}
export function useSignedInDevices() {
  const [attempt, setAttempt] = React.useState(0)
  const [state, setState] = React.useState<DevicesState>({ devices: null, failed: false })
  const [demo, setDemo] = React.useState(() => (liveMode ? [] : demoDevices()))
  const inBrowser = React.useSyncExternalStore(
    noSubscription,
    () => true,
    () => false
  )

  React.useEffect(() => {
    if (!liveMode) return
    let stale = false
    void Promise.resolve(rpcCall("my_sessions")).then(
      ({ data, error }) => {
        if (stale) return
        try {
          if (error) throw new Error(error.message)
          const answer = expectShape<Answer>("Your signed-in devices", mySessionsShape, data)
          if (!answer.ok) throw new Error("Refused")
          const devices = answer.sessions.map((session) => ({
            ...session,
            signedInAt: new Date(session.signedInAt),
            lastActiveAt: new Date(session.lastActiveAt),
          }))
          setState({ devices, failed: false })
        } catch {
          setState({ devices: null, failed: true })
        }
      },
      () => {
        if (!stale) setState({ devices: null, failed: true })
      }
    )
    return () => {
      stale = true
    }
  }, [attempt])

  const retry = () => {
    setState({ devices: null, failed: false })
    setAttempt((count) => count + 1)
  }
  // Supabase Auth ends the other sign-ins (the same service a password change goes through), then the audit log records how many. Run inside
  // useAction, which shows the standard failure toast. The list is read again afterwards so it shows what is left.
  const signOutOthers = async (others: number) => {
    if (!liveMode) {
      setDemo((devices) => devices.filter((device) => device.current))
      return
    }
    const { error } = await supabase!.auth.signOut({ scope: "others" })
    if (error) throw new Error(error.message)
    try {
      await rpcOk("note_signed_out_other_devices", { devices: others })
    } catch {
      // The devices are already signed out, so this is not a failure of the sign-out; say the audit entry is missing so it can be noted by hand.
      toast.error("Failed to record this in the audit log. Something went wrong on our end. Please try again.")
    }
    retry()
  }

  if (!liveMode) return { devices: inBrowser ? demo : null, failed: false, retry, signOutOthers }
  return { ...state, retry, signOutOthers }
}
