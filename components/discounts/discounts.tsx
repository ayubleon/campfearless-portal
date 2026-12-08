"use client"

import * as React from "react"
import { IconSearch } from "@tabler/icons-react"
import { FilterTrigger } from "@/components/common/filter-control"
import { FiltersBar, activeFilters } from "@/components/common/filters-bar"
import { rpcCall } from "@/lib/api"
import { discountedCampersShape, expectShape } from "@/lib/answer-shapes"
import { DiscountCodesCard } from "@/components/discounts/discount-codes"
import { EditionScope } from "@/components/common/edition-scope"
import { useSession } from "@/components/session/session-provider"
import { RestrictedCampsNotice, RestrictedTableMessage } from "@/components/common/restricted-camps-notice"
import { SortableHead } from "@/components/common/sortable-head"
import { TablePagination } from "@/components/common/table-pagination"
import { runningCamps, type CampId } from "@/lib/camp-data"
import { useRestrictedCamps } from "@/lib/use-restricted-camps"
import { cachedLoad } from "@/lib/page-cache"
import { usePage } from "@/lib/use-page"
import { pageCount } from "@/lib/paging"
import { campusLabel } from "@/lib/campuses"
import { percentLabel, showCode } from "@/lib/discount-codes"
import { currentEditionIds } from "@/lib/editions"
import { formatDateTime } from "@/lib/format"
import { campers, fullName } from "@/lib/records"
import { matchesSearch } from "@/lib/search-match"
import { byDate, byText, useSortedRows } from "@/lib/sort"
import { liveMode } from "@/lib/supabase"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card"
import { Input } from "@/ui/input"
import { Select, SelectContent, SelectItem } from "@/ui/select"
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/ui/table"
import { useTabSwap } from "@/lib/use-tab-swap"
import { cn } from "@/lib/utils"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/tabs"
import { Button } from "@/ui/button"

// A camper who registered with a discount code, before camp. The code is only sent to staff who can manage codes.
type DiscountedCamper = {
  id: string
  name: string
  age: number
  gender: string
  camp: string
  campus: string
  percent: number
  code: string | null
  registeredAt: Date
  arrived: boolean
}

const demoDiscounted = (): DiscountedCamper[] =>
  campers
    .filter((camper) => camper.waiver && currentEditionIds.includes(camper.editionId))
    .map((camper) => ({
      id: camper.id,
      name: fullName(camper),
      age: camper.age,
      gender: camper.gender,
      camp: camper.camp,
      campus: camper.campus,
      percent: 100,
      code: null,
      registeredAt: camper.waiver!.issuedAt,
      arrived: camper.status !== "Registered",
    }))

// Codes are stored without the dash the screen shows (ABCD-1234), so a code typed either way, in any case, finds its camper.
// Checked apart from the name search, which reads an all-digit search as a phone number.
function codeMatches(code: string | null, query: string) {
  const typed = query.replace(/[\s-]/g, "").toUpperCase()
  return code !== null && typed !== "" && code.includes(typed)
}

type ServerRow = Omit<DiscountedCamper, "registeredAt"> & { registeredAt: string }
// Kept in the browser for a minute, so leaving the screen and coming back doesn't download the list again. `fresh` skips that (the Refresh button).
async function loadDiscounted(fresh = false): Promise<DiscountedCamper[]> {
  if (!liveMode) return demoDiscounted()
  const rows = await cachedLoad(
    "screen",
    "discounted",
    async () => {
      const { data, error } = await rpcCall("waived_campers")
      if (error || !(data as { ok?: boolean } | null)?.ok) throw new Error("Couldn't load the discounted campers.")
      return expectShape<{ campers: ServerRow[] }>("Discounted campers", discountedCampersShape, data).campers
    },
    fresh
  )
  return rows.map((row) => ({ ...row, registeredAt: new Date(row.registeredAt) }))
}

function DiscountedCampers() {
  const { can } = useSession()
  const running = runningCamps()
  const restrictedCamps = useRestrictedCamps(running)
  const seeCodes = can("manage-discount-codes")
  const [rows, setRows] = React.useState<DiscountedCamper[] | null>(null)
  const [failed, setFailed] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [camp, setCamp] = React.useState("all")
  const [campus, setCampus] = React.useState("all")
  const [arrival, setArrival] = React.useState("all")
  const [percent, setPercent] = React.useState("all")
  const [pageSize, setPageSize] = React.useState(10)
  const load = React.useCallback(() => {
    loadDiscounted()
      .then((discounted) => {
        setRows(discounted)
        setFailed(false)
      })
      .catch(() => setFailed(true))
  }, [])
  React.useEffect(load, [load])

  // A restricted camp's discounted campers aren't sent to the screen at all (migration 0054), like the dashboard roster.
  const loaded = rows ?? []
  const restrictedAway = loaded.filter((row) => restrictedCamps.includes(row.camp as CampId))
  const all = loaded.filter((row) => !restrictedCamps.includes(row.camp as CampId))
  const campusOptions = Array.from(new Set(all.map((row) => row.campus))).sort((a, b) => a.localeCompare(b))
  // The discounts that have been set up in Codes, as they show on the campers who used them (100% first).
  const percentOptions = Array.from(new Set(all.map((row) => row.percent))).sort((a, b) => b - a)
  const filtered = all.filter(
    (row) =>
      (matchesSearch(query, [row.name, row.campus], []) || codeMatches(row.code, query)) &&
      (camp === "all" || row.camp === camp) &&
      (campus === "all" || row.campus === campus) &&
      (percent === "all" || row.percent === Number(percent)) &&
      (arrival === "all" || (arrival === "not-arrived" ? !row.arrived : row.arrived))
  )
  // Newest registration first; a heading click sorts, a third click goes back.
  const {
    rows: sorted,
    sort,
    toggle,
  } = useSortedRows<DiscountedCamper>(
    filtered,
    {
      camper: (a, b) => byText(a.name, b.name),
      age: (a, b) => a.age - b.age,
      gender: (a, b) => byText(a.gender, b.gender),
      camp: (a, b) => byText(a.camp, b.camp),
      campus: (a, b) => byText(a.campus, b.campus),
      code: (a, b) => byText(a.code ?? "", b.code ?? ""),
      discount: (a, b) => a.percent - b.percent,
      registeredOn: (a, b) => byDate(a.registeredAt, b.registeredAt),
      arrival: (a, b) => Number(a.arrived) - Number(b.arrived),
    },
    (a, b) => byDate(b.registeredAt, a.registeredAt)
  )
  const [page, setPage] = usePage(String(pageSize))
  const currentPage = Math.min(page, pageCount(sorted.length, pageSize))
  const start = (currentPage - 1) * pageSize
  const shown = sorted.slice(start, start + pageSize)
  const reset =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value)
      setPage(1)
    }
  const clearFilters = () => {
    setCamp("all")
    setCampus("all")
    setPercent("all")
    setArrival("all")
    setPage(1)
  }
  const filtersInUse = activeFilters({ camp, campus, percent, arrival }, { camp: "all", campus: "all", percent: "all", arrival: "all" })

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="text-base">Discounted campers</CardTitle>
        <CardDescription>Campers who registered with a discount code, newest first.{rows && ` ${all.length} in total.`}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {all.length > 0 && restrictedAway.length > 0 && (
          <RestrictedCampsNotice camps={restrictedCamps} message="Its discounted campers aren't shown until then." />
        )}
        <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
          <div className="relative max-w-md flex-1">
            <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="border bg-input/50 pl-8"
              aria-label="Search by name, campus or code"
              placeholder="Search"
              value={query}
              onChange={(event) => reset(setQuery)(event.target.value)}
            />
          </div>
          <FiltersBar active={filtersInUse} onReset={clearFilters}>
            {running.length > 1 && (
              <Select value={camp} onValueChange={reset(setCamp)}>
                <FilterTrigger aria-label="Camp" active={camp !== "all"} />
                <SelectContent>
                  <SelectItem value="all">All camps</SelectItem>
                  <SelectItem value="MYF">MYF</SelectItem>
                  <SelectItem value="MYA">MYA</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Select value={campus} onValueChange={reset(setCampus)}>
              <FilterTrigger aria-label="Campus" active={campus !== "all"} />
              <SelectContent>
                <SelectItem value="all">All campuses</SelectItem>
                {campusOptions.map((name) => (
                  <SelectItem key={name} value={name}>
                    {campusLabel(name)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={percent} onValueChange={reset(setPercent)}>
              <FilterTrigger aria-label="Discount" active={percent !== "all"} />
              <SelectContent>
                <SelectItem value="all">All discounts</SelectItem>
                {percentOptions.map((value) => (
                  <SelectItem key={value} value={String(value)}>
                    {percentLabel(value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={arrival} onValueChange={reset(setArrival)}>
              <FilterTrigger aria-label="Arrival" active={arrival !== "all"} />
              <SelectContent>
                <SelectItem value="all">All arrivals</SelectItem>
                <SelectItem value="not-arrived">Not arrived</SelectItem>
                <SelectItem value="checked-in">Checked in</SelectItem>
              </SelectContent>
            </Select>
          </FiltersBar>
        </div>
        <div className="-mx-(--card-spacing) overflow-x-auto border-y sm:mx-0 sm:rounded-2xl sm:border">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <SortableHead label="Camper" sortKey="camper" sort={sort} onSort={toggle} />
                <SortableHead label="Age" sortKey="age" sort={sort} onSort={toggle} />
                <SortableHead label="Gender" sortKey="gender" sort={sort} onSort={toggle} />
                <SortableHead label="Camp" sortKey="camp" sort={sort} onSort={toggle} />
                <SortableHead label="Campus" sortKey="campus" sort={sort} onSort={toggle} />
                {seeCodes && <SortableHead label="Code" sortKey="code" sort={sort} onSort={toggle} />}
                <SortableHead label="Discount" sortKey="discount" sort={sort} onSort={toggle} />
                <SortableHead label="Registered on" sortKey="registeredOn" sort={sort} onSort={toggle} />
                <SortableHead label="Arrival" sortKey="arrival" sort={sort} onSort={toggle} />
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((row) => (
                <TableRow key={row.id} className="hover:bg-muted/50">
                  <TableCell className="whitespace-nowrap font-medium">{row.name}</TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">{row.age}</TableCell>
                  <TableCell className="whitespace-nowrap">{row.gender}</TableCell>
                  <TableCell className="whitespace-nowrap">{row.camp}</TableCell>
                  <TableCell className="whitespace-nowrap">{campusLabel(row.campus)}</TableCell>
                  {seeCodes && <TableCell className="whitespace-nowrap tabular-nums">{row.code ? showCode(row.code) : "-"}</TableCell>}
                  <TableCell className="whitespace-nowrap">{percentLabel(row.percent)}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">{formatDateTime(row.registeredAt)}</TableCell>
                  <TableCell className={row.arrived ? "whitespace-nowrap" : "whitespace-nowrap text-muted-foreground"}>
                    {row.arrived ? "Checked in" : "Not arrived"}
                  </TableCell>
                </TableRow>
              ))}
              {rows === null && !failed && (
                <TableRow>
                  <TableCell colSpan={seeCodes ? 9 : 8} className="h-24 text-center text-muted-foreground">
                    Loading the discounted campers...
                  </TableCell>
                </TableRow>
              )}
              {failed && (
                <TableRow>
                  <TableCell colSpan={seeCodes ? 9 : 8} className="h-24 text-center text-muted-foreground">
                    Couldn't load the discounted campers.{" "}
                    <Button type="button" variant="link" className="h-auto p-0 text-sm" onClick={load}>
                      Try again
                    </Button>
                  </TableCell>
                </TableRow>
              )}
              {rows !== null && filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={seeCodes ? 9 : 8} className="h-auto py-10 text-center text-muted-foreground">
                    {all.length === 0 && restrictedAway.length > 0 ? (
                      <RestrictedTableMessage camps={restrictedCamps} />
                    ) : (
                      <span className="flex flex-col items-center gap-1">
                        {all.length === 0 ? "No campers have used a discount code yet." : "No discounted campers match these filters."}
                        {all.length > 0 && (
                          <Button
                            type="button"
                            variant="link"
                            className="h-auto p-0 text-sm"
                            onClick={() => {
                              setQuery("")
                              setCamp("all")
                              setCampus("all")
                              setPercent("all")
                              setArrival("all")
                            }}
                          >
                            Clear filters
                          </Button>
                        )}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        {filtered.length > 0 && <TablePagination page={currentPage} pageSize={pageSize} total={filtered.length} onPage={setPage} onPageSize={setPageSize} />}
      </CardContent>
    </Card>
  )
}

export function DiscountsScreen() {
  const { can } = useSession()
  const manage = can("manage-discount-codes")
  const [tab, setTab] = React.useState("discounted")
  // The pill moves at once; the content follows it in two steps (the old rows fade out, the new ones rise in).
  const { shown, phase, ref: swapRef } = useTabSwap(tab)
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6">
      <EditionScope>
        <Tabs value={tab} onValueChange={setTab} className="gap-4">
          {manage && (
            <TabsList>
              <TabsTrigger className="w-full" value="discounted">
                Discounted campers
              </TabsTrigger>
              <TabsTrigger className="w-full" value="codes">
                Discount codes
              </TabsTrigger>
            </TabsList>
          )}
          <div ref={swapRef as React.Ref<HTMLDivElement>} data-swap={phase} className="flex flex-col gap-4">
            <TabsContent value="discounted" forceMount className={cn("flex flex-col gap-4", shown !== "discounted" && "hidden")}>
              <DiscountedCampers />
            </TabsContent>
            {manage && (
              <TabsContent value="codes" forceMount className={cn("flex flex-col gap-4", shown !== "codes" && "hidden")}>
                <DiscountCodesCard />
              </TabsContent>
            )}
          </div>
        </Tabs>
      </EditionScope>
    </main>
  )
}
