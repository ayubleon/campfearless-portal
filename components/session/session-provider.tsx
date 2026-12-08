"use client"

import * as React from "react"
import { usePathname, useRouter } from "next/navigation"

import {
  applyLiveSession,
  applySession,
  can as canNow,
  canSeeCamp,
  currentUser,
  defaultUserId,
  isSuperAdmin,
  signInUsers,
  type LiveProfile,
} from "@/lib/session"
import { hydrateFromServer, type DataScope } from "@/lib/hydrate"
import { expectShape, profileShape } from "@/lib/answer-shapes"
import { clearPageCache } from "@/lib/page-cache"
import { ApiError, rpcOk, rpcCall } from "@/lib/api"
import { avatarPath, photoProblem, prepareAvatar } from "@/lib/profile-photo"
import { liveMode, supabase } from "@/lib/supabase"
import { noteSessionPlace } from "@/lib/session-place"
import { signInProblem } from "@/lib/sign-in-error"
import { captchaOptions } from "@/lib/turnstile"
import { SessionLoadFailed, SessionLoading } from "@/components/session/session-screens"

type Status = "loading" | "signedOut" | "signedIn" | "loadFailed"
type SessionValue = {
  userId: string
  user: typeof currentUser
  can: (permission: string) => boolean
  canSeeCamp: (camp: "MYF" | "MYA") => boolean
  isSuperAdmin: boolean
  live: boolean
  signInAs: (userId: string) => void
  signInWithPassword: (email: string, password: string, captchaToken?: string) => Promise<string | null>
  signOut: () => void
  // The signed-in person's profile photo (a short-lived address for the private file), or null for initials. Changing it shrinks the picture first.
  photoUrl: string | null
  changePhoto: (file: File) => Promise<void>
  removePhoto: () => Promise<void>
  // Re-reads Camp setup from the database and remounts the page, after a change that other screens depend on (an edition, a camp's settings).
  refreshData: (scopes?: DataScope[]) => Promise<void>
}
const SessionContext = React.createContext<SessionValue | null>(null)
const storageKey = "session"

// What to show while the session is read. Set password stays blank: it is only reached from an email link.
function LoadingScreen({ pathname }: { pathname: string }) {
  if (pathname === "/set-password") return <div className="min-h-svh" />
  return <SessionLoading />
}

// Who is signed in. With Supabase connected, the person signs in with their email and password and their profile and permissions come
// from the database; signed out, every page except Log in sends them to Log in. Without Supabase it is the demo: a sample person
// remembered in this browser.
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [userId, setUserId] = React.useState(defaultUserId)
  const [status, setStatus] = React.useState<Status>(liveMode ? "loading" : "signedIn")
  const [dataKey, setDataKey] = React.useState(0)
  const [photoUrl, setPhotoUrl] = React.useState<string | null>(null)
  const photoPath = React.useRef<string | null>(null)
  const loadFailed = React.useRef(false) // the last sign-in worked but the data could not be read

  // Demo mode.
  React.useEffect(() => {
    if (liveMode) return
    try {
      const stored = localStorage.getItem(storageKey)
      if (stored && signInUsers.some((user) => user.id === stored)) {
        applySession(stored)
        // eslint-disable-next-line react-hooks/set-state-in-effect -- the demo's remembered sign-in is read from browser storage after hydration
        setUserId(stored)
      }
    } catch {}
  }, [])

  // The photo is a private file; staff see it through a short-lived signed address (12 hours, enough for a working day).
  const showPhoto = React.useCallback(async (path: string | null) => {
    photoPath.current = path
    if (!path || !supabase) {
      setPhotoUrl(null)
      return
    }
    const { data } = await supabase.storage.from("profile-photos").createSignedUrl(path, 12 * 60 * 60)
    setPhotoUrl(data?.signedUrl ?? null)
  }, [])

  const changePhoto = React.useCallback(
    async (file: File) => {
      const problem = photoProblem(file)
      if (problem) throw new ApiError(problem)
      const blob = await prepareAvatar(file)
      if (!supabase) {
        setPhotoUrl(URL.createObjectURL(blob))
        return
      } // demo: kept for this visit only
      const old = photoPath.current
      const path = avatarPath(currentUser.id, Date.now(), blob.type)
      const { error } = await supabase.storage.from("profile-photos").upload(path, blob, { contentType: blob.type, cacheControl: "31536000" })
      if (error) throw new Error(error.message)
      await rpcOk("set_my_photo", { path })
      await showPhoto(path)
      if (old) void supabase.storage.from("profile-photos").remove([old]) // one photo per person
    },
    [showPhoto]
  )

  const removePhoto = React.useCallback(async () => {
    if (!supabase) {
      setPhotoUrl(null)
      return
    }
    const old = photoPath.current
    await rpcOk("set_my_photo", { path: null })
    await showPhoto(null)
    if (old) void supabase.storage.from("profile-photos").remove([old])
  }, [showPhoto])

  // Live mode: read the session, then the profile (null for an inactive or unknown account, who is signed out again).
  const loadProfile = React.useCallback(async (): Promise<boolean> => {
    if (!supabase) return false
    const {
      data: { session },
    } = await supabase.auth.getSession()
    if (!session) {
      clearPageCache()
      applyLiveSession(null)
      setPhotoUrl(null)
      setStatus("signedOut")
      return false
    }
    const { data } = await rpcCall("my_profile")
    // An invited person has a session but no profile yet: they finish on Set password, so they are not signed out there.
    if (!data) {
      if (window.location.pathname !== "/set-password") await supabase.auth.signOut()
      applyLiveSession(null)
      setStatus("signedOut")
      return false
    }
    // The profile decides what this person may do, so an answer that is not the shape the portal expects is a failed load, not a guess.
    let profile: LiveProfile
    try {
      profile = expectShape<LiveProfile>("Your profile", profileShape, data)
    } catch {
      loadFailed.current = true
      setStatus("loadFailed")
      return false
    }
    applyLiveSession(profile)
    setUserId(profile.id)
    noteSessionPlace(session.access_token)
    // The photo is only a picture in the corner: it loads alongside the data and never holds the portal back.
    void showPhoto(profile.photoPath ?? null).catch(() => undefined)
    try {
      await hydrateFromServer(undefined, { owner: profile.id, fresh: false })
    } catch (failure) {
      // Never open the portal on half the data: show the error page, with a way to try again.
      console.error("The portal couldn't load its data after sign-in:", failure)
      loadFailed.current = true
      setStatus("loadFailed")
      return false
    }
    loadFailed.current = false
    setStatus("signedIn")
    return true
  }, [showPhoto])

  // Re-reads what a save changed (all four lists when no scope is given) and rebuilds the screens from it.
  const refreshData = React.useCallback(async (scopes?: DataScope[]) => {
    if (!liveMode) return
    try {
      await hydrateFromServer(scopes)
    } finally {
      setDataKey((key) => key + 1)
    }
  }, [])

  React.useEffect(() => {
    if (!supabase) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- signing in is read from the auth service when the app opens
    void loadProfile()
    const { data } = supabase.auth.onAuthStateChange((event) => {
      // Not awaited inside the callback: Supabase asks for this so its own auth calls can't block each other.
      if (event === "SIGNED_OUT") setTimeout(() => void loadProfile(), 0)
    })
    return () => data.subscription.unsubscribe()
  }, [loadProfile])

  React.useEffect(() => {
    if (liveMode && status === "signedOut" && pathname !== "/login" && pathname !== "/set-password") router.replace("/login")
  }, [status, pathname, router])

  const signInAs = React.useCallback((id: string) => {
    applySession(id)
    setUserId(id)
    try {
      localStorage.setItem(storageKey, id)
    } catch {}
  }, [])

  const signInWithPassword = React.useCallback(
    async (email: string, password: string, captchaToken?: string) => {
      if (!supabase) return "Sign-in isn't available."
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password, options: captchaOptions(captchaToken ?? "") })
      if (error) return signInProblem(error, "Invalid email or password.")
      if (!(await loadProfile()))
        return loadFailed.current
          ? "We couldn't load the portal. Check your connection and try again."
          : "This account isn't active. Ask your camp administrator."
      return null
    },
    [loadProfile]
  )

  const signOut = React.useCallback(() => {
    if (supabase) {
      clearPageCache()
      void supabase.auth.signOut()
      return
    }
    applySession(defaultUserId)
    setUserId(defaultUserId)
    try {
      localStorage.removeItem(storageKey)
    } catch {}
  }, [])

  const value = React.useMemo(
    () => ({
      userId,
      user: currentUser,
      can: canNow,
      canSeeCamp,
      isSuperAdmin: isSuperAdmin(),
      live: liveMode,
      signInAs,
      signInWithPassword,
      signOut,
      refreshData,
      photoUrl,
      changePhoto,
      removePhoto,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the value reads the signed-in person from module state (`currentUser`, `isSuperAdmin()`), which changes when `status` does, so `status` is what makes it rebuild
    [userId, status, signInAs, signInWithPassword, signOut, refreshData, photoUrl, changePhoto, removePhoto]
  )
  // Until the profile is known, show nothing rather than a page the person may not be allowed to see.
  if (liveMode && status === "loadFailed")
    return (
      <SessionContext.Provider value={value}>
        <SessionLoadFailed
          onRetry={() => {
            setStatus("loading")
            void loadProfile()
          }}
          onSignOut={() => {
            void supabase?.auth.signOut()
            setStatus("signedOut")
          }}
        />
      </SessionContext.Provider>
    )
  if (liveMode && status === "loading")
    return (
      <SessionContext.Provider value={value}>
        <LoadingScreen pathname={pathname} />
      </SessionContext.Provider>
    )
  if (liveMode && status === "signedOut" && pathname !== "/login" && pathname !== "/set-password")
    return (
      <SessionContext.Provider value={value}>
        <div className="min-h-svh" />
      </SessionContext.Provider>
    )
  return (
    <SessionContext.Provider value={value}>
      <React.Fragment key={dataKey}>{children}</React.Fragment>
    </SessionContext.Provider>
  )
}

export function useSession() {
  const context = React.useContext(SessionContext)
  if (!context) throw new Error("useSession must be used within SessionProvider")
  return context
}
