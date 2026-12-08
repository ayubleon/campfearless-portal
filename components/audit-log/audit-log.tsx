"use client"

import * as React from "react"
import { endOfDay, format, startOfDay, subDays } from "date-fns"
import type { DateRange } from "react-day-picker"
import { X } from "lucide-react"
import { IconSearch } from "@tabler/icons-react"
import { FilterTrigger, FilterButton } from "@/components/common/filter-control"
import { FiltersBar, activeFilters } from "@/components/common/filters-bar"
import { SortableHead } from "@/components/common/sortable-head"
import { byDate, byText, useSortedRows, type SortState } from "@/lib/sort"
import { currentEditionIds, editions } from "@/lib/editions"
import { formatDateTime } from "@/lib/format"
import { rpcCall } from "@/lib/api"
import { usePage } from "@/lib/use-page"
import { buildSampleAuditEntries } from "@/lib/demo/audit-entries"
import { liveMode } from "@/lib/supabase"
import { toast } from "sonner"
import { Badge } from "@/ui/badge"
import { Button } from "@/ui/button"
import { Calendar } from "@/ui/calendar"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { Input } from "@/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover"
import { Select, SelectContent, SelectItem } from "@/ui/select"
import { Skeleton } from "@/ui/skeleton"
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/ui/table"
import { auditPageShape, expectShape } from "@/lib/answer-shapes"
import type { Area, Change, Entry } from "@/lib/audit-types"

const areas: { value: Area; label: string }[] = [
  { value: "users", label: "Users" },
  { value: "roles", label: "Roles" },
  { value: "camp-setup", label: "Camp setup" },
  { value: "campuses", label: "Networks and campuses" },
  { value: "campers", label: "Campers" },
  { value: "waivers-payments", label: "Discounts and payments" },
  { value: "sensitive", label: "Sensitive access" },
  { value: "sign-in", label: "Sign-in" },
]

// Entries about campers, waivers, payments, sensitive records and camp setup belong to an edition (the open one unless the entry says otherwise);
// users, roles, campuses and sign-in are not tied to one.
const editionTied: Area[] = ["campers", "waivers-payments", "camp-setup", "sensitive"]
const editionOf = (entry: Entry) => entry.edition ?? (editionTied.includes(entry.area) ? currentEditionIds[0] : null)

const pageSize = 10

// The first and last moment a "When" choice covers (null for no limit). The database filters with these; the sample data uses inWhen.
function whenBounds(when: string, range: DateRange | undefined): { from: Date | null; to: Date | null } {
  const now = new Date()
  if (when === "today") return { from: startOfDay(now), to: null }
  if (when === "7d") return { from: startOfDay(subDays(now, 6)), to: null }
  if (when === "30d") return { from: startOfDay(subDays(now, 29)), to: null }
  if (when === "custom" && range?.from) return { from: startOfDay(range.from), to: endOfDay(range.to ?? range.from) }
  return { from: null, to: null }
}
function inWhen(entry: Entry, when: string, range: DateRange | undefined) {
  const { from, to } = whenBounds(when, range)
  return (!from || entry.at >= from) && (!to || entry.at <= to)
}

function Detail({ entry, onOpen }: { entry: Entry; onOpen: () => void }) {
  const changes = entry.changes ?? []
  return (
    <span>
      <span className="font-medium">{entry.subject}</span>
      {entry.summary && <span className="text-muted-foreground"> · {entry.summary}</span>}
      {changes.length === 1 && (
        <span className="text-muted-foreground">
          {" "}
          · {changes[0].label} {changes[0].from} → <span className="text-foreground">{changes[0].to}</span>
        </span>
      )}
      {changes.length > 1 && (
        <span className="text-muted-foreground">
          {" "}
          ·{" "}
          <Button type="button" variant="link" className="h-auto p-0 text-foreground underline" onClick={onOpen}>
            {changes.length} changes
          </Button>
        </span>
      )}
    </span>
  )
}

// One audit row as the database sends it, and its conversion to what the table shows. Outside the screen so the conversion has one fixed identity
// and the page loader does not have to list it as something that could change.
type Row = Omit<Entry, "at"> & { at: string; edition: string | null; summary: string | null }
const toEntry = (row: Row): Entry => ({
  ...row,
  at: new Date(row.at),
  edition: row.edition ?? undefined,
  summary: row.summary ?? undefined,
  changes: (row.changes ?? []) as Change[],
})

export function AuditLogScreen({
  initialQuery = "",
  initialCamp = "all",
  initialArea = "all",
}: {
  initialQuery?: string
  initialCamp?: string
  initialArea?: string
}) {
  const [query, setQuery] = React.useState(initialQuery)
  const [camp, setCamp] = React.useState(initialCamp)
  const [when, setWhen] = React.useState("all")
  const [range, setRange] = React.useState<DateRange | undefined>()
  const [area, setArea] = React.useState(initialArea)
  const [edition, setEdition] = React.useState("all")
  const [open, setOpen] = React.useState<Entry | null>(null)

  // With the database connected the entries are read from it a page at a time: the search, filters and sorting are done there, so the log never
  // downloads every entry and older ones stay reachable. It only answers roles that may view the audit log. The sample data is filtered here instead.
  const [entries, setEntries] = React.useState<Entry[]>(() => (liveMode ? [] : buildSampleAuditEntries()))
  const [total, setTotal] = React.useState(0)
  const [loadingMore, setLoadingMore] = React.useState(false)
  const [serverSort, setServerSort] = React.useState<SortState>(null)
  const toggleServerSort = React.useCallback(
    (key: string) =>
      setServerSort((current) => (current?.key !== key ? { key, direction: "asc" } : current.direction === "asc" ? { key, direction: "desc" } : null)),
    []
  )
  const [searched, setSearched] = React.useState(initialQuery)
  React.useEffect(() => {
    const timer = setTimeout(() => setSearched(query), 300)
    return () => clearTimeout(timer)
  }, [query])
  const ticket = React.useRef(0)

  const askFor = React.useCallback(
    (offset: number) => {
      const { from, to } = whenBounds(when, range)
      return Promise.resolve(
        rpcCall("audit_entries_page", {
          p_search: searched,
          p_camp: camp,
          p_area: area,
          p_edition: edition === "all" ? null : edition,
          p_from: from?.toISOString() ?? null,
          p_to: to?.toISOString() ?? null,
          p_sort: serverSort?.key ?? "when",
          p_dir: serverSort?.direction ?? "desc",
          p_size: pageSize,
          p_offset: offset,
        })
      ).then(({ data, error }) => {
        const refusal = data as { ok?: boolean; message?: string } | null
        const failedMessage = "Failed to load the audit log. Something went wrong on our end. Please try again."
        if (error || !refusal?.ok) {
          toast.error(refusal?.message ?? failedMessage)
          return null
        }
        try {
          const result = expectShape<{ total: number; entries: Row[] }>("The audit log", auditPageShape, data)
          return { total: result.total, entries: result.entries.map(toEntry) }
        } catch {
          toast.error(failedMessage)
          return null
        }
      })
    },
    [searched, camp, area, edition, when, range, serverSort]
  )

  // Which search the rows on screen answer: while it is not the current one (the filters just changed), the table shows its loading rows.
  const [settledFor, setSettledFor] = React.useState<typeof askFor | null>(null)
  const loaded = !liveMode || settledFor === askFor
  // Any change to the search, filters or sorting starts again from the newest page.
  React.useEffect(() => {
    if (!liveMode) return
    const mine = ++ticket.current
    void askFor(0)
      .then((page) => {
        if (mine === ticket.current && page) {
          setEntries(page.entries)
          setTotal(page.total)
        }
      })
      .finally(() => {
        if (mine === ticket.current) setSettledFor(() => askFor)
      })
  }, [askFor])

  const loadMore = () => {
    const mine = ticket.current
    setLoadingMore(true)
    void askFor(entries.length)
      .then((page) => {
        if (mine === ticket.current && page) {
          setEntries((current) => [...current, ...page.entries])
          setTotal(page.total)
        }
      })
      .finally(() => setLoadingMore(false))
  }

  const filtered = liveMode
    ? entries
    : entries.filter((entry) => {
        const text =
          `${entry.user} ${entry.action} ${entry.subject} ${entry.summary ?? ""} ${(entry.changes ?? []).map((change) => `${change.label} ${change.from} ${change.to}`).join(" ")}`.toLowerCase()
        return (
          text.includes(query.trim().toLowerCase()) &&
          (camp === "all" || (camp === "system" ? entry.camp === null : entry.camp === camp)) &&
          (area === "all" || entry.area === area) &&
          (edition === "all" || editionOf(entry) === edition) &&
          inWhen(entry, when, range)
        )
      })

  // Heading clicks sort the log. Default: newest first, as the card says.
  const {
    rows: sortedEntries,
    sort: sampleSort,
    toggle: toggleSample,
  } = useSortedRows<Entry>(
    filtered,
    {
      when: (a, b) => byDate(a.at, b.at),
      user: (a, b) => byText(a.user, b.user),
      action: (a, b) => byText(a.action, b.action),
      detail: (a, b) => byText(a.subject, b.subject),
      camp: (a, b) => byText(a.camp ?? "~", b.camp ?? "~"), // system entries (no camp) last when ascending
    },
    (a, b) => byDate(b.at, a.at)
  )
  // The demo log shows ten more entries each time "Load more" is pressed, and starts over at ten when the search or a filter changes.
  const [pagesShown, setPagesShown] = usePage(JSON.stringify([query, camp, when, range, area, edition]))
  const shown = pagesShown * pageSize
  const sort = liveMode ? serverSort : sampleSort
  const toggle = liveMode ? toggleServerSort : toggleSample
  const rows = liveMode ? entries : sortedEntries.slice(0, shown)
  const matching = liveMode ? total : filtered.length
  const visible = liveMode ? entries.length : Math.min(shown, filtered.length)
  const clearFilters = () => {
    setCamp("all")
    setWhen("all")
    setArea("all")
    setEdition("all")
    setRange(undefined)
  }
  const filtersInUse = activeFilters({ camp, when, area, edition }, { camp: "all", when: "all", area: "all", edition: "all" })

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6">
      <Card className="min-w-0">
        <CardHeader className="gap-1">
          <CardTitle className="text-base">System activity</CardTitle>
          <CardDescription>Every change made in the portal, newest first. Entries can't be edited or deleted.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
            <div className="relative w-full max-w-md xl:flex-1">
              <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="border bg-input/50 pl-8"
                aria-label="Search by user, camper name, action"
                placeholder="Search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <FiltersBar active={filtersInUse} onReset={clearFilters}>
              <Select value={edition} onValueChange={setEdition}>
                <FilterTrigger aria-label="Edition" active={edition !== "all"} />
                <SelectContent>
                  <SelectItem value="all">All editions</SelectItem>
                  {editions.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={camp} onValueChange={setCamp}>
                <FilterTrigger aria-label="Camp" active={camp !== "all"} />
                <SelectContent>
                  <SelectItem value="all">All camps</SelectItem>
                  <SelectItem value="MYF">MYF</SelectItem>
                  <SelectItem value="MYA">MYA</SelectItem>
                  <SelectItem value="system">System-wide</SelectItem>
                </SelectContent>
              </Select>
              <Select value={when} onValueChange={setWhen}>
                <FilterTrigger aria-label="When" active={when !== "all"} />
                <SelectContent>
                  <SelectItem value="all">All time</SelectItem>
                  <SelectItem value="today">Today</SelectItem>
                  <SelectItem value="7d">Last 7 days</SelectItem>
                  <SelectItem value="30d">Last 30 days</SelectItem>
                  <SelectItem value="custom">Custom range</SelectItem>
                </SelectContent>
              </Select>
              {when === "custom" && (
                <Popover>
                  <PopoverTrigger asChild>
                    <FilterButton className="tabular-nums" active={Boolean(range?.from)}>
                      <span className="truncate">
                        {range?.from ? `${format(range.from, "dd/MM/yyyy")} – ${format(range.to ?? range.from, "dd/MM/yyyy")}` : "Pick dates"}
                      </span>
                    </FilterButton>
                  </PopoverTrigger>
                  <PopoverContent aria-label="Choose date range" className="w-auto overflow-hidden p-0" align="end">
                    <Calendar mode="range" selected={range} onSelect={setRange} defaultMonth={range?.from ?? new Date()} disabled={{ after: new Date() }} />
                  </PopoverContent>
                </Popover>
              )}
              <Select value={area} onValueChange={setArea}>
                <FilterTrigger aria-label="Action" active={area !== "all"} />
                <SelectContent>
                  <SelectItem value="all">All actions</SelectItem>
                  {areas.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FiltersBar>
          </div>

          <div className="-mx-(--card-spacing) overflow-x-auto border-y sm:mx-0 sm:rounded-2xl sm:border">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <SortableHead label="When" sortKey="when" sort={sort} onSort={toggle} />
                  <SortableHead label="User" sortKey="user" sort={sort} onSort={toggle} />
                  <SortableHead label="Action" sortKey="action" sort={sort} onSort={toggle} />
                  <SortableHead label="Detail" sortKey="detail" sort={sort} onSort={toggle} />
                  <SortableHead label="Camp" sortKey="camp" sort={sort} onSort={toggle} />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((entry) => (
                  <TableRow key={entry.id} className="hover:bg-muted/50">
                    <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">{formatDateTime(entry.at)}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {entry.user}
                      {entry.removed && <span className="text-muted-foreground"> (removed)</span>}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Badge variant="outline" className="whitespace-nowrap">
                        {entry.action}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Detail entry={entry} onOpen={() => setOpen(entry)} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{entry.camp ?? "-"}</TableCell>
                  </TableRow>
                ))}
                {!loaded &&
                  Array.from({ length: 10 }, (_, row) => (
                    <TableRow key={`loading-${row}`} aria-busy="true">
                      {Array.from({ length: 5 }, (_, cell) => (
                        <TableCell key={cell}>
                          <Skeleton className="h-4 w-full min-w-12" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                {loaded && matching === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                      <span className="flex flex-col items-center gap-1">
                        No entries match these filters.
                        <Button
                          type="button"
                          variant="link"
                          className="h-auto p-0 text-sm"
                          onClick={() => {
                            setQuery("")
                            setCamp("all")
                            setWhen("all")
                            setArea("all")
                            setEdition("all")
                            setRange(undefined)
                          }}
                        >
                          Clear filters
                        </Button>
                      </span>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {matching > 0 && (
            <div className="flex items-center justify-between gap-6">
              <p className="text-xs text-muted-foreground tabular-nums">
                Showing {visible} of {matching} entries
              </p>
              {visible < matching && (
                <Button type="button" variant="outline" disabled={loadingMore} onClick={() => (liveMode ? loadMore() : setPagesShown(pagesShown + 1))}>
                  {loadingMore ? "Loading..." : "Load more"}
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
          <DialogHeader className="relative space-y-1 text-left">
            <DialogTitle className="text-base font-bold leading-none tracking-tight">{open?.action}</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              <strong className="text-foreground">{open?.subject}</strong> by {open?.user}
              {open?.removed ? " (removed)" : ""}, <span className="tabular-nums">{open ? formatDateTime(open.at) : ""}</span>
            </DialogDescription>
            <Button type="button" variant="ghost" size="icon" aria-label="Close entry details" className="absolute right-0 top-0" onClick={() => setOpen(null)}>
              <X className="size-4" />
            </Button>
          </DialogHeader>
          <div className="flex max-h-72 flex-col gap-2 overflow-y-auto pt-4">
            {(open?.changes ?? []).map((change) => (
              <div key={change.label} className="rounded-2xl border bg-muted/20 px-4 py-3 text-sm">
                <div className="text-muted-foreground">{change.label}</div>
                <div className="tabular-nums">
                  {change.from} → <strong className="text-foreground">{change.to}</strong>
                </div>
              </div>
            ))}
          </div>
          <DialogFooter className="mt-4 flex-row justify-end gap-3 sm:mt-6">
            <Button type="button" variant="outline" onClick={() => setOpen(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  )
}
