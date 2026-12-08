"use client"

import * as React from "react"
import { IconSearch } from "@tabler/icons-react"
import { FilterTrigger } from "@/components/common/filter-control"
import { useSession } from "@/components/session/session-provider"
import { SortableHead } from "@/components/common/sortable-head"
import { TablePagination } from "@/components/common/table-pagination"
import { TribeLabel } from "@/components/tribes/tribe-label"
import { TribeMoveDialog, type MovingCamper } from "@/components/tribes/tribe-move-dialog"
import type { CampId } from "@/lib/camp-data"
import { currentEditionIds } from "@/lib/editions"
import { pageCount } from "@/lib/paging"
import { campers, fullName } from "@/lib/records"
import { byText, useSortedRows } from "@/lib/sort"
import { statusClass } from "@/lib/status"
import type { TribeStanding } from "@/lib/tribes"
import { usePage } from "@/lib/use-page"
import { cn } from "@/lib/utils"
import { Badge } from "@/ui/badge"
import { Button } from "@/ui/button"
import { Input } from "@/ui/input"
import { Select, SelectContent, SelectItem } from "@/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table"

export const allTribesFilter = "all"
export const noTribeFilter = "none"
const allGendersFilter = "all"
const defaultPageSize = 10

// Who is in which tribe for one camp, with a way to find a camper and (for those allowed) to move them.
export function TribeMembers({
  camp,
  tribes,
  filter,
  onFilter,
  onMoved,
}: {
  camp: CampId
  tribes: TribeStanding[]
  filter: string
  onFilter: (filter: string) => void
  onMoved: () => Promise<void>
}) {
  const { can } = useSession()
  const canMove = can("manage-tribes")
  const [query, setQuery] = React.useState("")
  const [genderFilter, setGenderFilter] = React.useState<string>(allGendersFilter)
  const [pageSize, setPageSize] = React.useState(defaultPageSize)
  const [moving, setMoving] = React.useState<MovingCamper | null>(null)

  const inCamp = campers.filter((camper) => camper.camp === camp && currentEditionIds.includes(camper.editionId))
  const filtered = inCamp.filter(
    (camper) =>
      fullName(camper).toLowerCase().includes(query.trim().toLowerCase()) &&
      (genderFilter === allGendersFilter || camper.gender === genderFilter) &&
      (filter === allTribesFilter || (filter === noTribeFilter ? !camper.tribeId : camper.tribeId === filter))
  )
  const { rows, sort, toggle } = useSortedRows(
    filtered,
    {
      camper: (a, b) => byText(fullName(a), fullName(b)),
      gender: (a, b) => byText(a.gender, b.gender),
      campus: (a, b) => byText(a.campus, b.campus),
      tribe: (a, b) => byText(a.tribe ?? "", b.tribe ?? ""),
      status: (a, b) => byText(a.status, b.status),
    },
    (a, b) => byText(fullName(a), fullName(b))
  )
  const [page, setPage] = usePage(`${camp}-${pageSize}-${filter}-${genderFilter}`)
  const currentPage = Math.min(page, pageCount(rows.length, pageSize))
  const start = (currentPage - 1) * pageSize
  const columnCount = canMove ? 6 : 5
  const resetPageAfter =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value)
      setPage(1)
    }

  return (
    <section className="flex min-w-0 flex-col gap-4" aria-label={`Campers of ${camp}`}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="border bg-input/50 pl-8"
            aria-label="Search by name"
            placeholder="Search"
            value={query}
            onChange={(event) => resetPageAfter(setQuery)(event.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Select value={filter} onValueChange={resetPageAfter(onFilter)}>
            <FilterTrigger aria-label="Tribe" active={filter !== allTribesFilter} />
            <SelectContent>
              <SelectItem value={allTribesFilter}>All tribes</SelectItem>
              <SelectItem value={noTribeFilter}>Not in a tribe yet</SelectItem>
              {tribes.map((tribe) => (
                <SelectItem key={tribe.id} value={tribe.id}>
                  {tribe.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={genderFilter} onValueChange={resetPageAfter(setGenderFilter)}>
            <FilterTrigger aria-label="Gender" active={genderFilter !== allGendersFilter} />
            <SelectContent>
              <SelectItem value={allGendersFilter}>All genders</SelectItem>
              <SelectItem value="Female">Female</SelectItem>
              <SelectItem value="Male">Male</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="overflow-x-auto rounded-2xl border">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <SortableHead label="Camper" sortKey="camper" sort={sort} onSort={toggle} />
              <SortableHead label="Gender" sortKey="gender" sort={sort} onSort={toggle} />
              <SortableHead label="Campus" sortKey="campus" sort={sort} onSort={toggle} />
              <SortableHead label="Tribe" sortKey="tribe" sort={sort} onSort={toggle} />
              <SortableHead label="Status" sortKey="status" sort={sort} onSort={toggle} />
              {canMove && (
                <TableHead className="w-24">
                  <span className="sr-only">Actions</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.slice(start, start + pageSize).map((camper) => (
              <TableRow key={camper.id}>
                <TableCell className="whitespace-nowrap font-medium">{fullName(camper)}</TableCell>
                <TableCell className="whitespace-nowrap">{camper.gender}</TableCell>
                <TableCell className="whitespace-nowrap">{camper.campus}</TableCell>
                <TableCell>
                  {camper.tribe && camper.tribeColour ? (
                    <TribeLabel name={camper.tribe} colour={camper.tribeColour} />
                  ) : (
                    <span className="text-muted-foreground">None yet</span>
                  )}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <Badge variant="outline" className={cn("whitespace-nowrap", statusClass(camper.status))}>
                    {camper.status}
                  </Badge>
                </TableCell>
                {canMove && (
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Move ${fullName(camper)}`}
                      disabled={tribes.length < 2}
                      onClick={() => setMoving({ id: camper.id, name: fullName(camper), tribeId: camper.tribeId ?? null })}
                    >
                      Move
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={columnCount} className="h-24 text-center text-muted-foreground">
                  {inCamp.length === 0 ? `No campers have registered for ${camp} yet.` : "No campers match these filters."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {rows.length > 0 && <TablePagination page={currentPage} pageSize={pageSize} total={rows.length} onPage={setPage} onPageSize={setPageSize} />}
      <TribeMoveDialog
        camper={moving}
        tribes={tribes}
        onOpenChange={(open) => {
          if (!open) setMoving(null)
        }}
        onMoved={onMoved}
      />
    </section>
  )
}
