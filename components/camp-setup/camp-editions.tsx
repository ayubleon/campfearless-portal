"use client"

import { placeNameMaxChars } from "@/lib/validation"
import * as React from "react"
import { format } from "date-fns"
import { AlertCircle, Lock, LockOpen, Pencil, Trash2, X } from "lucide-react"
import { IconDotsVertical, IconPlus } from "@tabler/icons-react"
import { toast } from "sonner"

import { editionDates, startNewEditionCamps } from "@/lib/camp-data"
import { editions as initialEditions, removeEdition, setEditionOpen, startEdition, type Edition } from "@/lib/editions"
import { campers, facilitators, payments } from "@/lib/records"
import { statusClass } from "@/lib/status"
import { useRowMotion } from "@/lib/use-row-motion"
import { cn } from "@/lib/utils"
import { Badge } from "@/ui/badge"
import { LoadingButton } from "@/components/common/loading-button"
import { useAction } from "@/lib/use-action"
import { ApiError, expectOk, rpcOk, rpcCall } from "@/lib/api"
import { liveMode } from "@/lib/supabase"
import { useSession } from "@/components/session/session-provider"
import { Button, buttonVariants } from "@/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/ui/dropdown-menu"
import { Input } from "@/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table"

const formatDate = (value: Date) => format(value, "dd/MM/yyyy")

function EditionDialog({
  edition,
  names,
  pending,
  onClose,
  onSave,
}: {
  edition: Edition | null
  names: string[]
  pending: boolean
  onClose: () => void
  onSave: (name: string) => void
}) {
  const [name, setName] = React.useState(edition?.name ?? "")
  const trimmed = name.trim()
  const taken = names.some((existing) => existing.toLowerCase() === trimmed.toLowerCase())
  const invalid = trimmed === "" || taken || trimmed === edition?.name
  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <DialogContent showCloseButton={false} className="gap-4 p-4 sm:max-w-lg sm:p-6">
        <DialogHeader className="relative space-y-1 text-left">
          <DialogTitle className="text-base font-bold leading-none tracking-tight">{edition ? "Rename edition" : "New edition"}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            For example, Easter 2026 or December 2026. Each camp's dates are set in its own setup card.
          </DialogDescription>
          <Button type="button" variant="ghost" size="icon" aria-label="Close edition dialog" className="absolute right-0 top-0" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Name
            <Input className="bg-input/50" value={name} maxLength={placeNameMaxChars} onChange={(event) => setName(event.target.value)} />
            {taken && <p className="text-sm font-normal text-destructive">An edition with this name already exists.</p>}
          </label>
        </div>
        <DialogFooter className="-mx-4 -mb-4 mt-4 shrink-0 flex-row justify-end gap-3 px-4 py-4 sm:-mx-6 sm:-mb-6 sm:mt-6 sm:px-6">
          <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton type="button" pending={pending} loadingLabel="Saving..." disabled={invalid} onClick={() => onSave(trimmed)}>
            {edition ? "Save name" : "Create edition"}
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function EditionsCard({
  canEdit = true,
  onNewEdition,
  onEditionsChange,
}: {
  canEdit?: boolean
  onNewEdition?: (id: string) => void
  onEditionsChange?: () => void
}) {
  const [list, setList] = React.useState<Edition[]>(() => initialEditions.map((item) => ({ ...item })))
  const [editing, setEditing] = React.useState<Edition | "new" | null>(null)
  const [closing, setClosing] = React.useState<Edition | null>(null)
  const [deleting, setDeleting] = React.useState<Edition | null>(null)
  const { pending, run } = useAction()
  const { refreshData, isSuperAdmin } = useSession()
  // Only one edition is open at a time: opening another closes the current one, after a confirmation.
  const [switching, setSwitching] = React.useState<{ name: string; reopen: Edition | null } | null>(null)
  const openOne = list.find((item) => item.open)
  const openEdition = async (name: string, reopen: Edition | null) => {
    if (liveMode) {
      // The database does it (it also closes the edition that was open); then everything is read again so every screen sees the new edition.
      if (reopen) {
        await rpcOk("reopen_edition", { edition: reopen.id })
        toast.success("Edition successfully reopened")
      } else {
        const { data, error } = await rpcCall("create_edition", { name })
        expectOk(data, error)
        toast.success("Edition successfully created")
        try {
          sessionStorage.setItem("camp-setup-tab", "setup")
        } catch {}
      }
      await refreshData(["camp"])
      return
    }
    if (reopen) {
      setList((current) => current.map((item) => ({ ...item, open: item.id === reopen.id })))
      setEditionOpen(reopen.id, true)
      toast.success("Edition successfully reopened")
      onEditionsChange?.()
      return
    }
    // A new edition keeps the last edition's fees and limits, but its camp dates start empty: the Super admin has to set them in Camp setup.
    const created: Edition = {
      id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      name,
      open: true,
      facilitatorFee: list[0]?.facilitatorFee ?? 0,
      restrictUntilCampDay: false,
    }
    setList((current) => [created, ...current.map((item) => ({ ...item, open: false }))])
    startEdition(created)
    startNewEditionCamps(created.id)
    toast.success("Edition successfully created")
    onNewEdition?.(created.id)
  }
  const deleteEdition = async (edition: Edition) => {
    if (liveMode) {
      await rpcOk("delete_edition", { edition: edition.id })
      await refreshData(["camp"])
    } else {
      const hasRegistrations = [...campers, ...facilitators, ...payments].some((record) => record.editionId === edition.id)
      if (hasRegistrations) throw new ApiError("This edition has registrations, so it can't be deleted. Close it instead.", "has_registrations")
      removeEdition(edition.id)
    }
    setList((current) => current.filter((item) => item.id !== edition.id))
    onEditionsChange?.()
  }
  // The year comes from the edition's camp dates (editions are named freely); one without dates yet counts as this year.
  const yearOf = (id: string) => editionDates(id)?.start.getFullYear() ?? new Date().getFullYear()
  const years = [...new Set(list.map((item) => yearOf(item.id)))].sort((a, b) => b - a)
  const startingEdition = initialEditions.find((item) => item.open) ?? initialEditions[0]
  const openYear = startingEdition ? yearOf(startingEdition.id) : new Date().getFullYear()
  const [year, setYear] = React.useState(String(openYear))
  const motion = useRowMotion(
    list,
    (item) => item.id,
    (item) => (item.open ? "Open" : "Closed")
  )
  const shown = year === "all" ? motion.rows : motion.rows.filter((item) => String(yearOf(item.id)) === year)
  const dates = (id: string) => {
    const range = editionDates(id)
    return range ? `${formatDate(range.start)} - ${formatDate(range.end)}` : "-"
  }
  const patch = (id: string, change: Partial<Edition>) => setList((current) => current.map((item) => (item.id === id ? { ...item, ...change } : item)))

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="text-base">Camp editions</CardTitle>
        <CardDescription>One run of the camps, with its own registrations and payments.</CardDescription>
        {canEdit && (
          <CardAction>
            <Button type="button" onClick={() => setEditing("new")}>
              <IconPlus />
              New edition
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <div className="mb-4 flex items-center justify-between gap-3">
          <Select value={year} onValueChange={setYear}>
            <SelectTrigger className="w-36" aria-label="Year">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All years</SelectItem>
              {years.map((item) => (
                <SelectItem key={item} value={String(item)}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-sm text-muted-foreground tabular-nums">
            {shown.length} of {list.length} editions
          </p>
        </div>
        <div className="hidden overflow-x-auto rounded-2xl border md:block">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="whitespace-nowrap">Edition</TableHead>
                <TableHead className="whitespace-nowrap">Dates</TableHead>
                <TableHead className="whitespace-nowrap">Status</TableHead>
                {canEdit && (
                  <TableHead className="w-10">
                    <span className="sr-only">More actions</span>
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((edition) => (
                <TableRow key={edition.id} className={cn("hover:bg-muted/50", motion.leaving(edition.id) && "row-leaving")}>
                  <TableCell className="whitespace-nowrap font-medium">{edition.name}</TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">{dates(edition.id)}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Badge
                      variant="outline"
                      className={cn("whitespace-nowrap", statusClass(edition.open ? "Open" : "Closed"), motion.popping(edition.id) && "badge-pop")}
                    >
                      {edition.open ? "Open" : "Closed"}
                    </Badge>
                  </TableCell>
                  {canEdit && (
                    <TableCell className="whitespace-nowrap">
                      <DropdownMenu>
                        <DropdownMenuTrigger type="button" className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="More actions">
                          <IconDotsVertical />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" sideOffset={6} className="min-w-44">
                          <DropdownMenuItem onSelect={() => setEditing(edition)}>
                            <Pencil />
                            Rename edition
                          </DropdownMenuItem>
                          {edition.open ? (
                            <DropdownMenuItem onSelect={() => setClosing(edition)}>
                              <Lock />
                              Close edition
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem
                              onSelect={() => (openOne ? setSwitching({ name: edition.name, reopen: edition }) : openEdition(edition.name, edition))}
                            >
                              <LockOpen />
                              Reopen edition
                            </DropdownMenuItem>
                          )}
                          {isSuperAdmin && (
                            <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(edition)}>
                              <Trash2 />
                              Delete edition
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="flex flex-col gap-2 md:hidden">
          {shown
            .filter((edition) => !motion.leaving(edition.id))
            .map((edition) => (
              <div key={edition.id} className="flex items-start justify-between gap-3 rounded-2xl border p-3">
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="font-medium">{edition.name}</div>
                  <div className="text-sm tabular-nums text-muted-foreground">{dates(edition.id)}</div>
                  <Badge variant="outline" className={cn("mt-1 w-fit whitespace-nowrap", statusClass(edition.open ? "Open" : "Closed"))}>
                    {edition.open ? "Open" : "Closed"}
                  </Badge>
                </div>
                {canEdit && (
                  <DropdownMenu>
                    <DropdownMenuTrigger type="button" className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="More actions">
                      <IconDotsVertical />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" sideOffset={6} className="min-w-44">
                      <DropdownMenuItem onSelect={() => setEditing(edition)}>
                        <Pencil />
                        Rename edition
                      </DropdownMenuItem>
                      {edition.open ? (
                        <DropdownMenuItem onSelect={() => setClosing(edition)}>
                          <Lock />
                          Close edition
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem
                          onSelect={() => (openOne ? setSwitching({ name: edition.name, reopen: edition }) : openEdition(edition.name, edition))}
                        >
                          <LockOpen />
                          Reopen edition
                        </DropdownMenuItem>
                      )}
                      {isSuperAdmin && (
                        <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(edition)}>
                          <Trash2 />
                          Delete edition
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            ))}
        </div>
      </CardContent>

      {editing && (
        <EditionDialog
          edition={editing === "new" ? null : editing}
          names={list.filter((item) => item !== editing).map((item) => item.name)}
          onClose={() => setEditing(null)}
          pending={pending}
          onSave={async (name) => {
            if (editing === "new") {
              if (openOne) {
                setSwitching({ name, reopen: null })
                setEditing(null)
                return
              }
              if (!(await run(() => openEdition(name, null), "create the edition"))) return
            } else {
              if (
                !(await run(async () => {
                  if (liveMode) await rpcOk("rename_edition", { edition: editing.id, name })
                  patch(editing.id, { name })
                  if (liveMode) await refreshData(["camp"])
                }, "rename the edition"))
              )
                return
              toast.success("Edition successfully renamed")
            }
            setEditing(null)
          }}
        />
      )}

      <Dialog
        open={switching !== null}
        onOpenChange={(next) => {
          if (!next) setSwitching(null)
        }}
      >
        <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
          <DialogHeader className="relative space-y-1 text-left">
            <DialogTitle className="flex items-center gap-2 pr-10 text-base font-bold leading-none tracking-tight">
              <AlertCircle className="text-destructive" />
              Open {switching?.name} and close {openOne?.name}?
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Only one edition can be open at a time, so <strong className="text-foreground">{openOne?.name}</strong> will close. Registration, check-in,
              discounts and payment checks stop for it. Its records stay in Reports.
            </DialogDescription>
            <Button type="button" variant="ghost" size="icon" aria-label="Close dialog" className="absolute right-0 top-0" onClick={() => setSwitching(null)}>
              <X className="size-4" />
            </Button>
          </DialogHeader>
          <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
            <Button type="button" variant="outline" disabled={pending} onClick={() => setSwitching(null)}>
              Cancel
            </Button>
            <LoadingButton
              type="button"
              pending={pending}
              loadingLabel="Opening..."
              onClick={async () => {
                if (!switching) return
                if (!(await run(() => openEdition(switching.name, switching.reopen), "open the edition"))) return
                setSwitching(null)
              }}
            >
              Open edition
            </LoadingButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={closing !== null}
        onOpenChange={(next) => {
          if (!next) setClosing(null)
        }}
      >
        <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
          <DialogHeader className="relative space-y-1 text-left">
            <DialogTitle className="flex items-center gap-2 pr-10 text-base font-bold leading-none tracking-tight">
              <AlertCircle className="text-destructive" />
              Close {closing?.name}?
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Registration, check-in, discounts and payment checks stop for <strong className="text-foreground">{closing?.name}</strong>, and its welcome page
              link stops taking sign-ups. Its records stay in Reports, and you can reopen it later.
            </DialogDescription>
            <Button type="button" variant="ghost" size="icon" aria-label="Close dialog" className="absolute right-0 top-0" onClick={() => setClosing(null)}>
              <X className="size-4" />
            </Button>
          </DialogHeader>
          <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
            <Button type="button" variant="outline" disabled={pending} onClick={() => setClosing(null)}>
              Cancel
            </Button>
            <LoadingButton
              type="button"
              pending={pending}
              loadingLabel="Closing..."
              onClick={async () => {
                if (!closing) return
                if (
                  !(await run(async () => {
                    if (liveMode) await rpcOk("close_edition", { edition: closing.id })
                    patch(closing.id, { open: false })
                    setEditionOpen(closing.id, false)
                    onEditionsChange?.()
                    if (liveMode) await refreshData(["camp"])
                  }, "close the edition"))
                )
                  return
                setClosing(null)
                toast.success("Edition successfully closed")
              }}
            >
              Close edition
            </LoadingButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={deleting !== null}
        onOpenChange={(next) => {
          if (!next) setDeleting(null)
        }}
      >
        <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
          <DialogHeader className="relative space-y-1 text-left">
            <DialogTitle className="flex items-center gap-2 pr-10 text-base font-bold leading-none tracking-tight">
              <AlertCircle className="text-destructive" />
              Delete {deleting?.name}?
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              <strong className="text-foreground">{deleting?.name}</strong>, its camp settings and its discount codes will be deleted. You can only delete an
              edition nobody has registered in. Otherwise, close it. This can&apos;t be undone.
            </DialogDescription>
            <Button type="button" variant="ghost" size="icon" aria-label="Close dialog" className="absolute right-0 top-0" onClick={() => setDeleting(null)}>
              <X className="size-4" />
            </Button>
          </DialogHeader>
          <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
            <Button type="button" variant="outline" disabled={pending} onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <LoadingButton
              type="button"
              variant="destructive"
              pending={pending}
              loadingLabel="Deleting..."
              onClick={async () => {
                if (!deleting) return
                if (!(await run(() => deleteEdition(deleting), "delete the edition"))) return
                setDeleting(null)
                toast.success("Edition successfully deleted")
              }}
            >
              Delete edition
            </LoadingButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
