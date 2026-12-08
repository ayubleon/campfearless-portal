"use client"

import * as React from "react"
import Link from "next/link"
import { IconChevronDown, IconDotsVertical } from "@tabler/icons-react"

import { FilterAction } from "@/components/common/filter-control"
import { RestrictedTableMessage } from "@/components/common/restricted-camps-notice"
import type { CampId } from "@/lib/camp-data"
import { Button, buttonVariants } from "@/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/ui/dropdown-menu"
import { TableCell, TableRow } from "@/ui/table"
import { ArrowRightLeft, History, Pencil } from "lucide-react"

// The parts of a report table that the Campers and the Facilitators report share, so the two can't drift apart.

// The "Columns" button and its list of tick boxes. A column the person may not see (medical details without permission) is left out of the list.
// Ticking a column puts it back in its usual place, not at the end. The menu stays open so several columns can be changed in one go.
export function ColumnsMenu<ColumnId extends string>({
  columns,
  visible,
  setVisible,
  isHidden,
}: {
  columns: readonly { id: ColumnId; label: string }[]
  visible: ColumnId[]
  setVisible: React.Dispatch<React.SetStateAction<ColumnId[]>>
  isHidden: (id: ColumnId) => boolean
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <FilterAction className="gap-1.5">
          Columns
          <IconChevronDown className="text-muted-foreground" />
        </FilterAction>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={6} className="min-w-48">
        <DropdownMenuLabel>Show columns</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {columns
          .filter((column) => !isHidden(column.id))
          .map((column) => (
            <DropdownMenuCheckboxItem
              key={column.id}
              checked={visible.includes(column.id)}
              onSelect={(event) => event.preventDefault()}
              onCheckedChange={(checked) =>
                setVisible((current) =>
                  checked ? columns.map((item) => item.id).filter((id) => id === column.id || current.includes(id)) : current.filter((id) => id !== column.id)
                )
              }
            >
              {column.label}
            </DropdownMenuCheckboxItem>
          ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// The menu at the end of a row. "Edit details" is offered only when `onEdit` is given (the person may edit and the record belongs to the open edition);
// "Change team" only when `onChangeTeam` is (a Super admin, on a facilitator of the open edition).
export function RowActionsMenu({ name, onEdit, onChangeTeam }: { name: string; onEdit?: () => void; onChangeTeam?: () => void }) {
  return (
    <TableCell className="whitespace-nowrap print:hidden">
      <DropdownMenu>
        <DropdownMenuTrigger type="button" className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="More actions">
          <IconDotsVertical />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className="min-w-44">
          {onEdit && (
            <DropdownMenuItem onSelect={onEdit}>
              <Pencil />
              Edit details
            </DropdownMenuItem>
          )}
          {onChangeTeam && (
            <DropdownMenuItem onSelect={onChangeTeam}>
              <ArrowRightLeft />
              Change team
            </DropdownMenuItem>
          )}
          <DropdownMenuItem asChild>
            <Link href={`/audit-log?q=${encodeURIComponent(name)}`}>
              <History />
              View activity
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </TableCell>
  )
}

// What the table shows when it has no rows: that the records are still loading, that nobody matches the filters, or that the people who would match are
// kept back because their camp has not reached its camp day. `noun` is "campers" or "facilitators".
export function EmptyReportRows({
  columnCount,
  loading,
  nothingMatches,
  noun,
  restrictedCamps,
  onClear,
}: {
  columnCount: number
  loading: boolean
  nothingMatches: boolean
  noun: string
  restrictedCamps: CampId[]
  onClear: () => void
}) {
  if (loading)
    return (
      <TableRow>
        <TableCell colSpan={columnCount} className="h-24 text-center text-muted-foreground">
          Loading the records for this edition...
        </TableCell>
      </TableRow>
    )
  return (
    <TableRow>
      <TableCell colSpan={columnCount} className="h-auto py-10 text-center text-muted-foreground">
        {nothingMatches ? (
          <span className="flex flex-col items-center gap-1">
            No {noun} match these filters.
            <Button type="button" variant="link" className="h-auto p-0 text-sm" onClick={onClear}>
              Clear filters
            </Button>
          </span>
        ) : (
          <RestrictedTableMessage camps={restrictedCamps} />
        )}
      </TableCell>
    </TableRow>
  )
}
