"use client"

import { LoadingButton } from "@/components/common/loading-button"
import { useAction } from "@/lib/use-action"
import { rpcOk } from "@/lib/api"
import { liveMode } from "@/lib/supabase"
import { useSession } from "@/components/session/session-provider"
import { placeNameMaxChars } from "@/lib/validation"
import { softCardGradient } from "@/lib/card-gradient"
import { useRowMotion } from "@/lib/use-row-motion"
import { cn } from "@/lib/utils"
import * as React from "react"
import { useResetState } from "@/lib/use-reset-state"
import { AlertCircle, ArrowRightLeft, Pencil, Plus, Trash2, X } from "lucide-react"
import { IconDotsVertical, IconLayoutGrid, IconList, IconPlus, IconSearch } from "@tabler/icons-react"
import { toast } from "sonner"

import { campusMeta, campusesByNetwork, initialNetworks, isCampusDeleted, markCampusDeleted, type Network } from "@/lib/campuses"
import { Button, buttonVariants } from "@/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/ui/dropdown-menu"
import { Input } from "@/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select"
import { Table, TableBody, TableCell, TableRow } from "@/ui/table"

type Campus = { id: string; name: string; networkId: string; campers: number }

// Sample registrations across all camps and editions, used to warn before deleting a campus. Kizazi and Lifeway are new campuses with none yet.
const sampleCampers = (name: string) =>
  ["Kizazi", "Lifeway"].includes(name) ? 0 : (([...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) * 7) % 58) + 3
const buildCampuses = (): Campus[] =>
  Object.entries(campusesByNetwork).flatMap(([networkId, names]) =>
    names
      .filter((name) => !isCampusDeleted(name))
      .map((name) => ({ id: campusMeta[name]?.id ?? `${networkId}-${name}`, name, networkId, campers: campusMeta[name]?.campers ?? sampleCampers(name) }))
  )

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "es"}`

type NameDialogState =
  | { kind: "add-network" }
  | { kind: "rename-network"; network: Network }
  | { kind: "add-campus"; networkId?: string }
  | { kind: "rename-campus"; campus: Campus }

function MoreMenu({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger type="button" className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label={label}>
        <IconDotsVertical />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="min-w-44">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function NameDialog({
  state,
  networks,
  campuses,
  onClose,
  onSave,
}: {
  state: NameDialogState | null
  networks: Network[]
  campuses: Campus[]
  onClose: () => void
  onSave: (name: string, networkId: string) => void
}) {
  const { pending, run } = useAction()
  const [name, setName] = useResetState(state?.kind === "rename-network" ? state.network.name : state?.kind === "rename-campus" ? state.campus.name : "", state)
  const [networkId, setNetworkId] = useResetState(state?.kind === "add-campus" ? (state.networkId ?? "") : "", state)

  if (!state) return <Dialog open={false} />
  const isNetwork = state.kind === "add-network" || state.kind === "rename-network"
  const currentId = state.kind === "rename-network" ? state.network.id : state.kind === "rename-campus" ? state.campus.id : null
  const taken = (isNetwork ? networks : campuses).some((item) => item.id !== currentId && item.name.toLowerCase() === name.trim().toLowerCase())
  const unchanged =
    (state.kind === "rename-network" && name.trim() === state.network.name) || (state.kind === "rename-campus" && name.trim() === state.campus.name)
  const valid = name.trim() !== "" && !taken && !unchanged && (state.kind !== "add-campus" || networkId !== "")
  const copy = {
    "add-network": { title: "Add network", description: "Networks group campuses for reports.", label: "Network name", button: "Add network" },
    "rename-network": { title: "Rename network", description: "Reports show the new name for every campus in it.", label: "Name", button: "Save name" },
    "add-campus": { title: "Add campus", description: "Campers choose their campus when they register.", label: "Campus name", button: "Add campus" },
    "rename-campus": { title: "Rename campus", description: "Every registration at this campus is updated too.", label: "Name", button: "Save name" },
  }[state.kind]

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
        <DialogHeader className="relative space-y-1 text-left">
          <DialogTitle className="text-base font-bold leading-none tracking-tight">{copy.title}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">{copy.description}</DialogDescription>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Close ${copy.title.toLowerCase()}`}
            className="absolute right-0 top-0"
            onClick={onClose}
          >
            <X className="size-4" />
          </Button>
        </DialogHeader>
        <div className="flex flex-col gap-4 pt-4">
          <label className="flex flex-col gap-2 text-sm font-medium">
            {copy.label}
            <Input className="bg-input/50" maxLength={placeNameMaxChars} value={name} onChange={(event) => setName(event.target.value)} />
            {taken && <span className="text-sm font-normal text-destructive">A {isNetwork ? "network" : "campus"} with this name already exists.</span>}
          </label>
          {state.kind === "add-campus" && (
            <label className="flex flex-col gap-2 text-sm font-medium">
              Network
              <Select value={networkId} onValueChange={setNetworkId}>
                <SelectTrigger className="w-full bg-input/50">
                  <SelectValue placeholder="Choose a network" />
                </SelectTrigger>
                <SelectContent>
                  {[...networks].sort(byName).map((network) => (
                    <SelectItem key={network.id} value={network.id}>
                      {network.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
          )}
        </div>
        <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton
            type="button"
            pending={pending}
            loadingLabel="Saving..."
            disabled={!valid}
            onClick={() => run(() => onSave(name.trim(), networkId), "save the name")}
          >
            {copy.button}
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function DeleteDialog({
  target,
  onCancel,
  onConfirm,
}: {
  target: { id: string; name: string; kind: "campus" | "network"; campers?: number; campuses?: number } | null
  onCancel: () => void
  onConfirm: () => void
}) {
  const { pending, run } = useAction()
  const blocked = target?.kind === "network" && (target.campuses ?? 0) > 0
  return (
    <Dialog open={target !== null} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
        <DialogHeader className="relative space-y-1 text-left">
          <DialogTitle className="flex items-center gap-2 pr-8 text-base font-bold leading-none tracking-tight">
            <AlertCircle className="text-destructive" />
            {blocked ? `Can't delete ${target?.name} yet` : `Delete ${target?.kind}?`}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {blocked ? (
              <>
                It still has <strong className="text-foreground">{plural(target?.campuses ?? 0, "campus")}</strong>. Move them to another network first, then
                delete it.
              </>
            ) : target?.kind === "campus" ? (
              target.campers ? (
                <>
                  <strong className="text-foreground">{target.name}</strong> will no longer be available for new registrations. The{" "}
                  <strong className="text-foreground">{target.campers} campers</strong> already registered keep it across all camps and editions, and reports
                  show it as <strong className="text-foreground">{target.name} (deleted)</strong>.
                </>
              ) : (
                <>
                  No camper has registered at <strong className="text-foreground">{target.name}</strong>, so it is removed completely.
                </>
              )
            ) : (
              <>
                This permanently deletes the <strong className="text-foreground">{target?.name}</strong> network.
              </>
            )}
          </DialogDescription>
          <Button type="button" variant="ghost" size="icon" aria-label="Close delete dialog" className="absolute right-0 top-0" onClick={onCancel}>
            <X className="size-4" />
          </Button>
        </DialogHeader>
        <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
          {!blocked && (
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          )}
          {blocked ? (
            <Button type="button" className="col-span-2" onClick={onCancel}>
              Got it
            </Button>
          ) : (
            <LoadingButton type="button" pending={pending} loadingLabel="Deleting..." onClick={() => run(onConfirm, `delete the ${target?.kind}`)}>
              Delete {target?.kind}
            </LoadingButton>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function MoveDialog({
  campus,
  networks,
  onClose,
  onMove,
}: {
  campus: Campus | null
  networks: Network[]
  onClose: () => void
  onMove: (networkId: string) => void
}) {
  const { pending, run } = useAction()
  const [networkId, setNetworkId] = useResetState(campus?.networkId ?? "", campus)

  return (
    <Dialog open={campus !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
        <DialogHeader className="relative space-y-1 text-left">
          <DialogTitle className="text-base font-bold leading-none tracking-tight">Move campus</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Reports count <strong className="text-foreground">{campus?.name}</strong>&apos;s campers under the new network.
          </DialogDescription>
          <Button type="button" variant="ghost" size="icon" aria-label="Close move campus" className="absolute right-0 top-0" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </DialogHeader>
        <div className="flex flex-col gap-4 pt-4">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Network
            <Select value={networkId} onValueChange={setNetworkId}>
              <SelectTrigger className="w-full bg-input/50">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[...networks].sort(byName).map((network) => (
                  <SelectItem key={network.id} value={network.id}>
                    {network.name}
                    {network.id === campus?.networkId ? " (current)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        </div>
        <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton
            type="button"
            pending={pending}
            loadingLabel="Moving..."
            disabled={!campus || networkId === campus.networkId}
            onClick={() => run(() => onMove(networkId), "move the campus")}
          >
            Move campus
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function CampusesAndNetworksScreen() {
  const [networks, setNetworks] = React.useState(initialNetworks)
  const [campuses, setCampuses] = React.useState(buildCampuses)
  const { refreshData } = useSession()
  const [query, setQuery] = React.useState("")
  const [nameDialog, setNameDialog] = React.useState<NameDialogState | null>(null)
  const [deleting, setDeleting] = React.useState<{ id: string; name: string; kind: "campus" | "network"; campers?: number; campuses?: number } | null>(null)
  const [moving, setMoving] = React.useState<Campus | null>(null)
  // Cards or a list: the choice is remembered on this device.
  const [view, setView] = React.useState<"cards" | "list">("cards")
  // Read after hydration: the server cannot know this device's choice, so starting from it would not match the server's page.
  React.useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- a one-time read of browser storage
      if (localStorage.getItem("campus-view") === "list") setView("list")
    } catch {}
  }, [])
  const chooseView = (next: "cards" | "list") => {
    setView(next)
    try {
      localStorage.setItem("campus-view", next)
    } catch {}
  }

  const sortedNetworks = [...networks].sort(byName)
  const campusMotion = useRowMotion(campuses, (campus) => campus.id)
  const campusesIn = (networkId: string) => campusMotion.rows.filter((campus) => campus.networkId === networkId).sort(byName)
  // The search matches a campus name or a network name. A network that matches shows all its campuses; otherwise only the campuses that match.
  const needle = query.trim().toLowerCase()
  const searching = needle !== ""
  const shown = sortedNetworks
    .map((network) => {
      const all = campusesIn(network.id)
      const networkMatches = network.name.toLowerCase().includes(needle)
      return { network, all, members: networkMatches ? all : all.filter((campus) => campus.name.toLowerCase().includes(needle)) }
    })
    .filter((group) => !searching || group.members.length > 0)
  const campusActions = (campus: Campus) => (
    <>
      <DropdownMenuItem onSelect={() => setNameDialog({ kind: "rename-campus", campus })}>
        <Pencil />
        Rename campus
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => setMoving(campus)}>
        <ArrowRightLeft />
        Move to network…
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" onSelect={() => setDeleting({ id: campus.id, name: campus.name, kind: "campus", campers: campus.campers })}>
        <Trash2 />
        Delete campus
      </DropdownMenuItem>
    </>
  )
  const networkActions = (network: Network, count: number) => (
    <>
      <DropdownMenuItem onSelect={() => setNameDialog({ kind: "add-campus", networkId: network.id })}>
        <Plus />
        Add campus to network
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => setNameDialog({ kind: "rename-network", network })}>
        <Pencil />
        Rename network
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" onSelect={() => setDeleting({ id: network.id, name: network.name, kind: "network", campuses: count })}>
        <Trash2 />
        Delete network
      </DropdownMenuItem>
    </>
  )

  const save = async (name: string, networkId: string) => {
    if (!nameDialog) return
    if (liveMode) {
      // The database does it, then everything is read again so the lists carry the real ids.
      if (nameDialog.kind === "add-network") await rpcOk("add_network", { name })
      else if (nameDialog.kind === "rename-network") await rpcOk("rename_network", { network: nameDialog.network.id, name })
      else if (nameDialog.kind === "add-campus") await rpcOk("add_campus", { name, network: networkId })
      else await rpcOk("rename_campus", { campus: nameDialog.campus.id, name })
      toast.success(
        {
          "add-network": "Network successfully added",
          "rename-network": "Network successfully renamed",
          "add-campus": "Campus successfully added",
          "rename-campus": "Campus successfully renamed",
        }[nameDialog.kind]
      )
      setNameDialog(null)
      await refreshData(["campuses", "records"])
      return
    }
    if (nameDialog.kind === "add-network") {
      setNetworks((current) => [...current, { id: `network-${Date.now()}`, name }])
      toast.success("Network successfully added")
    } else if (nameDialog.kind === "rename-network") {
      const { id } = nameDialog.network
      setNetworks((current) => current.map((network) => (network.id === id ? { ...network, name } : network)))
      toast.success("Network successfully renamed")
    } else if (nameDialog.kind === "add-campus") {
      setCampuses((current) => [...current, { id: `campus-${Date.now()}`, name, networkId, campers: 0 }])
      toast.success("Campus successfully added")
    } else {
      const { id } = nameDialog.campus
      setCampuses((current) => current.map((campus) => (campus.id === id ? { ...campus, name } : campus)))
      toast.success("Campus successfully renamed")
    }
    setNameDialog(null)
  }

  const confirmDelete = async () => {
    if (!deleting) return
    if (liveMode) {
      if (deleting.kind === "campus") await rpcOk("delete_campus", { campus: deleting.id })
      else await rpcOk("delete_network", { network: deleting.id })
      toast.success(deleting.kind === "campus" ? "Campus successfully deleted" : "Network successfully deleted")
      setDeleting(null)
      await refreshData(["campuses", "records"])
      return
    }
    if (deleting.kind === "campus") {
      // A campus with registrations is archived (reports keep it, marked deleted); one with none is erased.
      if (deleting.campers) markCampusDeleted(deleting.name)
      setCampuses((current) => current.filter((campus) => campus.id !== deleting.id))
    } else setNetworks((current) => current.filter((network) => network.id !== deleting.id))
    toast.success(deleting.kind === "campus" ? "Campus successfully deleted" : "Network successfully deleted")
    setDeleting(null)
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6">
      <div className="grid grid-cols-2 gap-4">
        <div className={cn("rounded-2xl border bg-muted/20 px-4 py-3", softCardGradient)}>
          <div className="text-base font-semibold tabular-nums">{networks.length}</div>
          <div className="text-sm text-muted-foreground">Networks</div>
        </div>
        <div className={cn("rounded-2xl border bg-muted/20 px-4 py-3", softCardGradient)}>
          <div className="text-base font-semibold tabular-nums">{campuses.length}</div>
          <div className="text-sm text-muted-foreground">Campuses</div>
        </div>
      </div>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="text-base">Networks and campuses</CardTitle>
          <CardDescription>Networks group campuses for reports.</CardDescription>
          <CardAction>
            <Button type="button" onClick={() => setNameDialog({ kind: "add-network" })}>
              <IconPlus />
              Add network
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="relative max-w-md flex-1">
              <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="border bg-input/50 pl-8"
                aria-label="Search by campus or network"
                placeholder="Search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <div role="group" aria-label="View" className="flex shrink-0 gap-0.5 rounded-2xl border bg-muted/50 p-0.5">
              <Button
                type="button"
                size="icon-sm"
                variant={view === "cards" ? "secondary" : "ghost"}
                aria-label="Show as cards"
                aria-pressed={view === "cards"}
                onClick={() => chooseView("cards")}
              >
                <IconLayoutGrid />
              </Button>
              <Button
                type="button"
                size="icon-sm"
                variant={view === "list" ? "secondary" : "ghost"}
                aria-label="Show as list"
                aria-pressed={view === "list"}
                onClick={() => chooseView("list")}
              >
                <IconList />
              </Button>
            </div>
          </div>
          {view === "list" ? (
            <div className="-mx-(--card-spacing) overflow-x-auto border-y sm:mx-0 sm:rounded-2xl sm:border">
              <Table>
                <TableBody>
                  {shown.map(({ network, all, members }) => (
                    <React.Fragment key={network.id}>
                      <TableRow className="bg-muted/30 hover:bg-muted/30">
                        <TableCell className="w-full whitespace-nowrap py-2 text-xs font-medium text-muted-foreground">
                          {network.name} · <span className="tabular-nums">{plural(all.length, "campus")}</span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap py-2">
                          <MoreMenu label={`More actions for ${network.name}`}>{networkActions(network, all.length)}</MoreMenu>
                        </TableCell>
                      </TableRow>
                      {members.length > 0 ? (
                        members.map((campus) => (
                          <TableRow key={campus.id} className={cn("hover:bg-muted/50", campusMotion.leaving(campus.id) && "row-leaving")}>
                            <TableCell className="w-full whitespace-nowrap font-medium">{campus.name}</TableCell>
                            <TableCell className="whitespace-nowrap">
                              <MoreMenu label={`More actions for ${campus.name}`}>{campusActions(campus)}</MoreMenu>
                            </TableCell>
                          </TableRow>
                        ))
                      ) : (
                        <TableRow className="hover:bg-transparent">
                          <TableCell colSpan={2} className="whitespace-nowrap text-muted-foreground">
                            No campuses yet.
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {shown.map(({ network, all, members }) => (
                <section key={network.id} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border">
                  <div className="flex items-start justify-between gap-6 p-4">
                    <div className="flex flex-col gap-1">
                      <h3 className="text-base font-bold leading-none">{network.name}</h3>
                      <p className="text-sm text-muted-foreground tabular-nums">{plural(all.length, "campus")}</p>
                    </div>
                    <MoreMenu label={`More actions for ${network.name}`}>{networkActions(network, all.length)}</MoreMenu>
                  </div>
                  <div className="flex flex-1 flex-wrap content-start gap-2 border-t bg-muted/40 p-4">
                    {members.length > 0 ? (
                      members
                        .filter((campus) => !campusMotion.leaving(campus.id))
                        .map((campus) => (
                          <DropdownMenu key={campus.id}>
                            <DropdownMenuTrigger
                              type="button"
                              aria-label={`Actions for ${campus.name}`}
                              className="rounded-md border bg-muted/50 px-2.5 py-1 text-sm outline-none hover:bg-muted focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=open]:border-foreground/35 data-[state=open]:bg-muted"
                            >
                              {campus.name}
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" sideOffset={6} className="min-w-44">
                              {campusActions(campus)}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ))
                    ) : (
                      <span className="text-sm text-muted-foreground">No campuses yet.</span>
                    )}
                  </div>
                </section>
              ))}
            </div>
          )}
          {shown.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No campuses match your search.</p>}
        </CardContent>
      </Card>

      <NameDialog state={nameDialog} networks={networks} campuses={campuses} onClose={() => setNameDialog(null)} onSave={save} />
      <DeleteDialog target={deleting} onCancel={() => setDeleting(null)} onConfirm={confirmDelete} />
      <MoveDialog
        campus={moving}
        networks={networks}
        onClose={() => setMoving(null)}
        onMove={async (networkId) => {
          const id = moving?.id
          if (liveMode && id) {
            await rpcOk("move_campus", { campus: id, network: networkId })
            toast.success("Campus successfully moved")
            setMoving(null)
            await refreshData(["campuses", "records"])
            return
          }
          setCampuses((current) => current.map((campus) => (campus.id === id ? { ...campus, networkId } : campus)))
          setMoving(null)
          toast.success("Campus successfully moved")
        }}
      />
    </main>
  )
}
