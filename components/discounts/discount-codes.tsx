"use client"

import * as React from "react"
import { AlertCircle, Ban, Check, Copy, Download, Eye, KeyRound, X } from "lucide-react"
import { IconDotsVertical, IconLayoutRows } from "@tabler/icons-react"
import { toast } from "sonner"
import { FilterAction, FilterTrigger } from "@/components/common/filter-control"
import { InfoTip } from "@/components/camp-setup/setup-card"
import { LoadingButton } from "@/components/common/loading-button"
import { SortableHead } from "@/components/common/sortable-head"
import { useSession } from "@/components/session/session-provider"
import { callApi, rpcOk } from "@/lib/api"
import { campusMeta } from "@/lib/campuses"
import { toCsv } from "@/lib/csv"
import {
  batchesInView,
  batchHasCodesLeft,
  campusPasswordMessage,
  codeStatus,
  facilitatorsLabel,
  groupBatches,
  hasCampusPassword,
  percentLabel,
  randomCampusPassword,
  randomCode,
  showCode,
  validBatchRequest,
  type Batch,
  type BatchView,
  type DiscountCode,
} from "@/lib/discount-codes"
import {
  addDemoCodes,
  batchCsv,
  batchFile,
  chooseableCampuses,
  demoCodeStrings,
  download,
  loadCodes,
  openEditionName,
  voidDemoCode,
} from "@/lib/discount-codes-data"
import { formatDateTime } from "@/lib/format"
import { byDate, byNumber, byText, useSortedRows } from "@/lib/sort"
import { statusClass } from "@/lib/status"
import { liveMode } from "@/lib/supabase"
import { useAction } from "@/lib/use-action"
import { useResetState } from "@/lib/use-reset-state"
import { cn } from "@/lib/utils"
import { Badge } from "@/ui/badge"
import { CampLabel } from "@/components/common/camp-label"
import { Button, buttonVariants } from "@/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/ui/dropdown-menu"
import { Input } from "@/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/tooltip"

type MadeBatch = { campus: string; percent: number; codes: string[]; password?: string | null }

export function DiscountCodesCard() {
  const { can } = useSession()
  const [codes, setCodes] = React.useState<DiscountCode[] | null>(null)
  const [failed, setFailed] = React.useState(false)
  const [creating, setCreating] = React.useState(false)
  const [made, setMade] = React.useState<MadeBatch | null>(null)
  const [viewing, setViewing] = React.useState<string | null>(null)
  const [showingPassword, setShowingPassword] = React.useState<string | null>(null)
  const [group, setGroup] = React.useState<"none" | "campus">("none")
  const [view, setView] = React.useState<BatchView>("active")

  const reload = React.useCallback(
    (fresh = true) =>
      loadCodes(fresh)
        .then((loadedCodes) => {
          setCodes(loadedCodes)
          setFailed(false)
        })
        .catch(() => setFailed(true)),
    []
  )
  React.useEffect(() => {
    void reload(false)
  }, [reload])

  const allBatches = React.useMemo(() => (codes ? groupBatches(codes) : []), [codes])
  // Newest batch first until a heading is clicked; a click on Campus brings a campus's batches together.
  const {
    rows: batches,
    sort,
    toggle,
  } = useSortedRows<Batch>(
    allBatches,
    {
      campus: (a, b) => byText(a.campus, b.campus),
      discount: (a, b) => byNumber(a.percent, b.percent),
      codes: (a, b) => byNumber(a.codes.length, b.codes.length),
      used: (a, b) => byNumber(a.used, b.used),
      edition: (a, b) => byText(a.edition, b.edition),
      created: (a, b) => byDate(a.createdAt, b.createdAt),
    },
    (a, b) => byDate(b.createdAt, a.createdAt)
  )
  // Grouped by campus: the campuses A to Z, each with its batches in the order the table is sorted, and a header with the campus totals.
  const shown = React.useMemo(() => batchesInView(batches, view), [batches, view])
  const groups = React.useMemo(() => {
    const byCampus = new Map<string, Batch[]>()
    for (const batch of shown) byCampus.set(batch.campus, [...(byCampus.get(batch.campus) ?? []), batch])
    return [...byCampus.entries()].sort(([a], [b]) => byText(a, b))
  }, [shown])
  if (!can("manage-discount-codes")) return null
  const grouped = group === "campus"
  const hiddenCount = batches.length - batches.filter(batchHasCodesLeft).length
  const viewed = batches.find((batch) => batch.id === viewing) ?? null
  const passwordBatch = batches.find((batch) => batch.id === showingPassword) ?? null

  // One row of the table. In the grouped view the campus is in the group header, so its own column is left out.
  const batchRow = (batch: Batch) => (
    <TableRow key={batch.id} className="hover:bg-muted/50">
      {!grouped && <TableCell className="whitespace-nowrap font-medium">{batch.campus}</TableCell>}
      <TableCell className="whitespace-nowrap">{percentLabel(batch.percent)}</TableCell>
      <TableCell className="whitespace-nowrap text-right tabular-nums">{batch.codes.length}</TableCell>
      <TableCell className="whitespace-nowrap text-right tabular-nums">{batch.used}</TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground">{batch.edition}</TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">{formatDateTime(batch.createdAt)}</TableCell>
      <TableCell className="whitespace-nowrap">
        <DropdownMenu>
          <DropdownMenuTrigger className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="More actions">
            <IconDotsVertical />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={6} className="min-w-44">
            <DropdownMenuItem onSelect={() => setViewing(batch.id)}>
              <Eye />
              View codes
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => download(batchFile(batch.campus), batchCsv(batch))}>
              <Download />
              Download list
            </DropdownMenuItem>
            {batch.password && (
              <DropdownMenuItem onSelect={() => setShowingPassword(batch.id)}>
                <KeyRound />
                Show password
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  )

  return (
    <Card>
      <CardHeader className="max-sm:has-data-[slot=card-action]:grid-cols-1 max-sm:has-data-[slot=card-action]:gap-y-3">
        <CardTitle className="text-base">Discount codes</CardTitle>
        <CardDescription>Make codes that take a percentage off a camper's or facilitator's fee. 100% waives it.</CardDescription>
        <CardAction className="flex flex-wrap gap-3 max-sm:col-start-1 max-sm:row-span-1 max-sm:row-start-3 max-sm:justify-start max-sm:justify-self-start">
          <Select value={view} onValueChange={(value) => setView(value as BatchView)}>
            <FilterTrigger aria-label="Show batches" active={view !== "active"} />
            <SelectContent>
              <SelectItem value="active">Codes left</SelectItem>
              <SelectItem value="used-up">Used codes</SelectItem>
              <SelectItem value="all">All batches</SelectItem>
            </SelectContent>
          </Select>
          <DropdownMenu>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <FilterAction aria-label="Group codes" className={cn("w-(--control-h) px-0", grouped && "bg-(color:--filter-hover)")}>
                    <IconLayoutRows />
                  </FilterAction>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent>Group codes</TooltipContent>
            </Tooltip>
            <DropdownMenuContent align="end" sideOffset={6} className="min-w-44">
              <DropdownMenuRadioGroup value={group} onValueChange={(value) => setGroup(value as "none" | "campus")}>
                <DropdownMenuRadioItem value="none">No grouping</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="campus">Group by campus</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" onClick={() => setCreating(true)}>
            Create codes
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {failed ? (
          <p className="text-sm text-muted-foreground">
            Couldn't load the codes.{" "}
            <Button variant="link" className="h-auto p-0 text-sm" onClick={() => void reload()}>
              Try again
            </Button>
          </p>
        ) : codes === null ? (
          <p className="text-sm text-muted-foreground">Loading the codes...</p>
        ) : batches.length === 0 ? (
          <p className="text-sm text-muted-foreground">No codes yet. Create a batch for a campus and give the codes out.</p>
        ) : shown.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {view === "active" ? "Every batch is used up." : "No batch is used up yet."}{" "}
            <Button variant="link" className="h-auto p-0 text-sm" onClick={() => setView("all")}>
              Show all batches
            </Button>
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="-mx-(--card-spacing) overflow-x-auto border-y sm:mx-0 sm:rounded-2xl sm:border">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    {!grouped && <SortableHead label="Campus" sortKey="campus" sort={sort} onSort={toggle} />}
                    <SortableHead label="Discount" sortKey="discount" sort={sort} onSort={toggle} />
                    <SortableHead label="Codes" sortKey="codes" sort={sort} onSort={toggle} className="text-right" />
                    <SortableHead label="Used" sortKey="used" sort={sort} onSort={toggle} className="text-right" />
                    <SortableHead label="Edition" sortKey="edition" sort={sort} onSort={toggle} />
                    <SortableHead label="Created" sortKey="created" sort={sort} onSort={toggle} />
                    <TableHead className="w-10 whitespace-nowrap">
                      <span className="sr-only">More actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {grouped
                    ? groups.map(([campus, list]) => (
                        <React.Fragment key={campus}>
                          <TableRow className="bg-muted/30 hover:bg-muted/30">
                            <TableCell colSpan={6} className="py-2 text-xs font-medium text-muted-foreground">
                              {campus} · {list.reduce((sum, batch) => sum + batch.used, 0)}/{list.reduce((sum, batch) => sum + batch.codes.length, 0)} used
                            </TableCell>
                          </TableRow>
                          {list.map(batchRow)}
                        </React.Fragment>
                      ))
                    : shown.map(batchRow)}
                </TableBody>
              </Table>
            </div>
            {view === "active" && hiddenCount > 0 && (
              <p className="text-xs text-muted-foreground">
                {hiddenCount} used-up {hiddenCount === 1 ? "batch is" : "batches are"} hidden.{" "}
                <Button variant="link" className="h-auto p-0 text-xs" onClick={() => setView("all")}>
                  Show all batches
                </Button>
              </p>
            )}
          </div>
        )}
      </CardContent>
      <CreateDialog
        open={creating}
        onOpenChange={setCreating}
        onMade={(result) => {
          setMade(result)
          void reload()
        }}
      />
      <MadeDialog made={made} onClose={() => setMade(null)} />
      <PasswordDialog batch={passwordBatch} onClose={() => setShowingPassword(null)} />
      <CodesDialog batch={viewed} onClose={() => setViewing(null)} onChanged={() => reload()} />
    </Card>
  )
}

function CreateDialog({ open, onOpenChange, onMade }: { open: boolean; onOpenChange: (open: boolean) => void; onMade: (made: MadeBatch) => void }) {
  const [audience, setAudience] = useResetState<"campers" | "facilitators">("campers", open)
  const [campus, setCampus] = useResetState("", open)
  const [quantity, setQuantity] = useResetState("20", open)
  const [percent, setPercent] = useResetState("100", open)
  const { pending, run } = useAction()

  const count = Number(quantity)
  const off = Number(percent)
  const forFacilitators = audience === "facilitators"
  const target = forFacilitators ? facilitatorsLabel : campus
  const problem = validBatchRequest(count, off, target)
  const edition = openEditionName()

  const create = async () => {
    let result: MadeBatch | null = null
    if (
      !(await run(async () => {
        if (liveMode) {
          const answer = (
            forFacilitators
              ? await rpcOk("create_facilitator_discount_codes", { quantity: count, percent: off })
              : await rpcOk("create_discount_codes", { campus: campusMeta[campus]?.id, quantity: count, percent: off })
          ) as { codes?: string[]; password?: string | null }
          result = { campus: target, percent: off, codes: answer.codes ?? [], password: answer.password ?? null }
        } else {
          await callApi(() => undefined)
          const batchId = crypto.randomUUID()
          const password = hasCampusPassword(target, off) ? randomCampusPassword(target) : null
          const existing = demoCodeStrings()
          const codes: string[] = []
          while (codes.length < count) {
            const next = randomCode()
            if (!existing.has(next)) {
              existing.add(next)
              codes.push(next)
            }
          }
          addDemoCodes([
            ...codes.map((code) => ({
              id: crypto.randomUUID(),
              batchId,
              edition,
              campus: target,
              code,
              percent: off,
              createdAt: new Date(),
              batchPassword: password,
              voided: false,
              usedAt: null,
              usedBy: null,
              usedCamp: null,
            })),
          ])
          result = { campus: target, percent: off, codes, password }
        }
      }, "create the codes"))
    )
      return
    onOpenChange(false)
    toast.success("Codes successfully created")
    if (result) onMade(result)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="gap-4 p-4 sm:max-w-lg sm:p-6">
        <DialogHeader className="relative space-y-1 text-left">
          <DialogTitle className="text-base font-bold leading-none tracking-tight">Create codes</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {forFacilitators ? "Each code works once, for one facilitator" : "Each code works once, for one camper"}
            {edition ? ` in ${edition}` : ""}.
          </DialogDescription>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close create codes"
            className="absolute right-0 top-0"
            onClick={() => onOpenChange(false)}
          >
            <X className="size-4" />
          </Button>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 text-sm font-medium">
            Codes for
            <div className="flex gap-3">
              <Button type="button" variant={forFacilitators ? "outline" : "default"} aria-pressed={!forFacilitators} onClick={() => setAudience("campers")}>
                Campers
              </Button>
              <Button
                type="button"
                variant={forFacilitators ? "default" : "outline"}
                aria-pressed={forFacilitators}
                onClick={() => setAudience("facilitators")}
              >
                Facilitators
              </Button>
            </div>
          </div>
          {!forFacilitators && (
            <div className="flex flex-col gap-2 text-sm font-medium">
              Campus
              <Select value={campus} onValueChange={setCampus}>
                <SelectTrigger aria-label="Campus" className="w-full bg-input/50">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {chooseableCampuses().map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <label className="flex flex-col gap-2 text-sm font-medium">
              Number of codes
              <Input
                className="bg-input/50 tabular-nums"
                inputMode="numeric"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value.replace(/\D/g, "").slice(0, 3))}
              />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
              Discount
              <div className="relative">
                <Input
                  className="bg-input/50 pr-8 tabular-nums"
                  inputMode="numeric"
                  value={percent}
                  onChange={(event) => setPercent(event.target.value.replace(/\D/g, "").slice(0, 3))}
                />
                <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
              </div>
            </label>
          </div>
          {target !== "" && problem !== "" && <p className="text-sm text-destructive">{problem}</p>}
        </div>
        <DialogFooter className="-mx-4 -mb-4 mt-4 shrink-0 flex-row justify-end gap-3 px-4 py-4 sm:-mx-6 sm:-mb-6 sm:mt-6 sm:px-6">
          <Button variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <LoadingButton pending={pending} loadingLabel="Creating..." disabled={problem !== ""} onClick={create}>
            Create codes
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// The campus lead's password and the page it opens, with one button to copy both for a message to the lead.
function PasswordBlock({ password, className }: { password: string; className?: string }) {
  const [copied, setCopied] = useResetState(false, password)
  const message = campusPasswordMessage(password)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message)
      setCopied(true)
      toast.success("Message copied")
    } catch {
      toast.error("Failed to copy the message. Something went wrong on our end. Please try again.")
    }
  }
  return (
    <div className={cn("flex flex-col gap-3 rounded-lg border bg-muted/50 p-3", className)}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            Campus password
            <InfoTip label="What the campus password does">
              Lets the campus lead register their campers for free, one place each. It stops when the places run out or the batch is voided.
            </InfoTip>
          </p>
          <p className="text-lg font-semibold tabular-nums tracking-wide">{password}</p>
        </div>
        <Button type="button" variant="outline" size="icon" aria-label="Copy the password with a message for the lead" onClick={() => void copy()}>
          {copied ? <Check /> : <Copy />}
        </Button>
      </div>
    </div>
  )
}

function PasswordDialog({ batch, onClose }: { batch: Batch | null; onClose: () => void }) {
  return (
    <Dialog open={batch !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="gap-0 p-4 sm:max-w-md">
        <DialogHeader className="relative space-y-1 text-left">
          <DialogTitle className="text-base font-bold leading-none tracking-tight">{batch ? `${batch.campus} password` : "Password"}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {batch ? `${batch.unused} of ${batch.codes.length} places left.` : ""}
          </DialogDescription>
          <Button type="button" variant="ghost" size="icon" aria-label="Close password" className="absolute right-0 top-0" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </DialogHeader>
        {batch?.password && <PasswordBlock password={batch.password} className="mt-4" />}
        <DialogFooter className="mt-4 flex-row justify-end">
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// Shown once, right after the codes are made: the list to copy or download and hand out.
function MadeDialog({ made, onClose }: { made: MadeBatch | null; onClose: () => void }) {
  const [copied, setCopied] = useResetState(false, made)
  const text = made ? made.codes.map(showCode).join("\n") : ""
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      toast.success("Codes successfully copied")
    } catch {
      toast.error("Failed to copy the codes. Something went wrong on our end. Please try again.")
    }
  }
  return (
    <Dialog
      open={made !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent showCloseButton={false} className="gap-0 p-4 sm:max-w-xl">
        <DialogHeader className="relative space-y-1 text-left">
          <DialogTitle className="text-base font-bold leading-none tracking-tight">
            {made ? `${made.codes.length} codes for ${made.campus}` : "Codes"}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {made ? `${percentLabel(made.percent)}. Copy or download them to hand out. They stay here if you need them again.` : ""}
          </DialogDescription>
          <Button type="button" variant="ghost" size="icon" aria-label="Close codes" className="absolute right-0 top-0" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </DialogHeader>
        <div className="mt-4 grid max-h-72 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
          {made?.codes.map((code) => (
            <div key={code} className="rounded-md border bg-muted/50 px-2.5 py-1 text-center text-sm tabular-nums">
              {showCode(code)}
            </div>
          ))}
        </div>
        {made?.password && <PasswordBlock password={made.password} className="mt-4" />}
        <DialogFooter className="mt-4 flex-row justify-end gap-3">
          <Button variant="outline" onClick={() => void copy()}>
            {copied ? "Copied" : "Copy all"}
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              made &&
              download(
                batchFile(made.campus),
                toCsv(
                  ["Code", "Campus", "Discount"],
                  made.codes.map((code) => [showCode(code), made.campus, `${made.percent}%`])
                )
              )
            }
          >
            Download list
          </Button>
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function CodesDialog({ batch, onClose, onChanged }: { batch: Batch | null; onClose: () => void; onChanged: () => Promise<void> }) {
  const [voiding, setVoiding] = React.useState<DiscountCode | null>(null)
  const { pending, run } = useAction()

  const confirmVoid = async () => {
    if (!voiding) return
    if (
      !(await run(async () => {
        if (liveMode) await rpcOk("void_discount_code", { code_id: voiding.id })
        else {
          await callApi(() => undefined)
          voidDemoCode(voiding.id)
        }
      }, "void the code"))
    )
      return
    setVoiding(null)
    toast.success("Code successfully voided")
    await onChanged()
  }

  return (
    <>
      <Dialog
        open={batch !== null}
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
      >
        <DialogContent showCloseButton={false} className="gap-0 p-4 sm:max-w-xl">
          <DialogHeader className="relative space-y-1 text-left">
            <DialogTitle className="text-base font-bold leading-none tracking-tight">{batch ? `${batch.campus} codes` : "Codes"}</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              {batch ? `${percentLabel(batch.percent)}. ${batch.unused} unused, ${batch.used} used, ${batch.voided} voided.` : ""}
            </DialogDescription>
            <Button type="button" variant="ghost" size="icon" aria-label="Close codes" className="absolute right-0 top-0" onClick={onClose}>
              <X className="size-4" />
            </Button>
          </DialogHeader>
          <div className="mt-4 max-h-80 overflow-auto rounded-2xl border">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="whitespace-nowrap">Code</TableHead>
                  <TableHead className="whitespace-nowrap">Status</TableHead>
                  <TableHead className="whitespace-nowrap">Used by</TableHead>
                  <TableHead className="w-10 whitespace-nowrap">
                    <span className="sr-only">More actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batch?.codes.map((code) => {
                  const status = codeStatus(code)
                  return (
                    <TableRow key={code.id} className="hover:bg-muted/50">
                      <TableCell className="whitespace-nowrap font-medium tabular-nums">{showCode(code.code)}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant="outline" className={cn("whitespace-nowrap", statusClass(status === "Unused" ? "Open" : status))}>
                          {status}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {code.usedBy === null ? (
                          "-"
                        ) : (
                          <span className="inline-flex items-center gap-2">
                            {code.usedCamp && <CampLabel camp={code.usedCamp} />}
                            {code.usedBy}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {status === "Unused" && (
                          <DropdownMenu>
                            <DropdownMenuTrigger className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="More actions">
                              <IconDotsVertical />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" sideOffset={6} className="min-w-44">
                              <DropdownMenuItem variant="destructive" onSelect={() => setVoiding(code)}>
                                <Ban />
                                Void code
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
          <DialogFooter className="mt-4 flex-row justify-end gap-3">
            <Button variant="outline" onClick={() => batch && download(batchFile(batch.campus), batchCsv(batch))}>
              Download list
            </Button>
            <Button onClick={onClose}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={voiding !== null}
        onOpenChange={(open) => {
          if (!open) setVoiding(null)
        }}
      >
        <DialogContent showCloseButton={false} className="sm:max-w-lg">
          <DialogHeader className="relative space-y-1 text-left">
            <DialogTitle className="flex items-center gap-2 text-base font-bold leading-none tracking-tight">
              <AlertCircle className="text-destructive" />
              Void this code?
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              <strong className="text-foreground">{voiding ? showCode(voiding.code) : ""}</strong> will stop working at once. This can't be undone.
            </DialogDescription>
            <Button type="button" variant="ghost" size="icon" aria-label="Close void code" className="absolute right-0 top-0" onClick={() => setVoiding(null)}>
              <X className="size-4" />
            </Button>
          </DialogHeader>
          <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
            <Button variant="outline" disabled={pending} onClick={() => setVoiding(null)}>
              Cancel
            </Button>
            <LoadingButton pending={pending} loadingLabel="Voiding..." onClick={confirmVoid}>
              Void code
            </LoadingButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
