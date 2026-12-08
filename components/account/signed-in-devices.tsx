"use client"

import * as React from "react"
import { AlertCircle, Monitor, Smartphone, Tablet, X } from "lucide-react"
import { toast } from "sonner"

import { AndroidLogo, AppleLogo, WindowsLogo } from "@/components/account/platform-logos"
import { LoadingButton } from "@/components/common/loading-button"

import {
  deviceKind,
  deviceName,
  devicePlatform,
  lastActiveText,
  placeText,
  shortDate,
  type DeviceKind,
  type DevicePlatform,
  type SignedInDevice,
} from "@/lib/devices"
import { statusClass } from "@/lib/status"
import { useAction } from "@/lib/use-action"
import { useSignedInDevices } from "@/lib/use-signed-in-devices"
import { Badge } from "@/ui/badge"
import { Button } from "@/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { Skeleton } from "@/ui/skeleton"

const loadingRows = 2
const kindIcon: Record<DeviceKind, typeof Monitor> = { phone: Smartphone, tablet: Tablet, computer: Monitor }
const platformIcon: Record<DevicePlatform, typeof AppleLogo> = { apple: AppleLogo, windows: WindowsLogo, android: AndroidLogo }

const destructiveOutline = "border-destructive/50 bg-destructive/10 text-destructive hover:bg-destructive/20 hover:text-destructive"

// Account: the devices this person is signed in on and roughly where, with a way to sign out all but this one.
export function SignedInDevices() {
  const { devices, failed, retry, signOutOthers } = useSignedInDevices()
  const [confirming, setConfirming] = React.useState(false)
  const others = devices?.filter((device) => !device.current).length ?? 0

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Signed-in devices</CardTitle>
        <CardDescription>Your general area is estimated from your IP address.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col">
        {failed ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">Failed to load your devices. Something went wrong on our end. Please try again.</p>
            <Button variant="outline" className="shrink-0" onClick={retry}>
              Try again
            </Button>
          </div>
        ) : devices ? (
          devices.map((device) => <DeviceRow key={device.id} device={device} />)
        ) : (
          Array.from({ length: loadingRows }, (_, index) => <DeviceRowSkeleton key={index} />)
        )}
      </CardContent>
      {/* Below the list, as on most apps' device pages: people look at the devices first, then act. */}
      {others > 0 && (
        <CardFooter className="justify-end">
          <Button variant="outline" className={destructiveOutline} onClick={() => setConfirming(true)}>
            Sign out other devices
          </Button>
        </CardFooter>
      )}
      <SignOutOthersDialog open={confirming} others={others} onClose={() => setConfirming(false)} onConfirm={() => signOutOthers(others)} />
    </Card>
  )
}

function SignOutOthersDialog({ open, others, onClose, onConfirm }: { open: boolean; others: number; onClose: () => void; onConfirm: () => Promise<void> }) {
  const { pending, run } = useAction()
  const confirm = async () => {
    if (!(await run(onConfirm, "sign out your other devices"))) return
    onClose()
    toast.success("Other devices successfully signed out")
  }
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !pending && onClose()}>
      <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
        <DialogHeader className="relative space-y-1 text-left">
          <DialogTitle className="flex items-center gap-2 pr-10 text-base font-bold leading-none tracking-tight">
            <AlertCircle className="text-destructive" />
            Sign out other devices?
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            <strong className="text-foreground">
              {others} other {others === 1 ? "device" : "devices"}
            </strong>{" "}
            will be signed out and need your password to sign in again. You stay signed in here.
          </DialogDescription>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close sign out confirmation"
            className="absolute right-0 top-0"
            disabled={pending}
            onClick={onClose}
          >
            <X className="size-4" />
          </Button>
        </DialogHeader>
        <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
          <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton type="button" pending={pending} loadingLabel="Signing out..." onClick={confirm}>
            Sign out
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function DeviceRow({ device }: { device: SignedInDevice }) {
  const Icon = kindIcon[deviceKind(device.userAgent)]
  const platform = devicePlatform(device.userAgent)
  const Platform = platform ? platformIcon[platform] : null
  const now = new Date()
  // The device in use is active by definition, whatever its last refresh says.
  const lastActive = device.current ? "Active now" : lastActiveText(device.lastActiveAt, now)
  const place = placeText(device.city, device.country)
  return (
    <div className="flex items-start gap-3 border-t py-3 first:border-t-0 first:pt-0 last:pb-0">
      {/* A plain outline, with the maker's mark (Apple, Windows or Android) cut into its corner, as on Instagram's login activity. */}
      <span aria-hidden className="relative mt-0.5 flex size-8 shrink-0 items-center justify-center text-foreground">
        <Icon className="size-7" strokeWidth={1.5} />
        {Platform && (
          <span className="absolute -bottom-1 -right-1 rounded-sm bg-card p-0.5">
            <Platform className="size-3" />
          </span>
        )}
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
          {deviceName(device.userAgent)}
          {device.current && (
            <Badge variant="outline" className={statusClass("This device")}>
              This device
            </Badge>
          )}
        </div>
        <div className="text-sm text-muted-foreground">{place ? `${place} · ${lastActive}` : lastActive}</div>
        <div className="text-xs text-muted-foreground">Signed in {shortDate(device.signedInAt, now)}</div>
      </div>
    </div>
  )
}

function DeviceRowSkeleton() {
  return (
    <div className="flex items-start gap-3 border-t py-3 first:border-t-0 first:pt-0 last:pb-0">
      <Skeleton className="size-8 shrink-0 rounded-md" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-full max-w-56" />
      </div>
    </div>
  )
}
