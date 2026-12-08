import { IconChevronLeft, IconChevronRight, IconChevronsLeft, IconChevronsRight } from "@tabler/icons-react"

import { pageCount } from "@/lib/paging"
import { Button } from "@/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select"

// The footer under a long table (the shadcn dashboard-01 pattern): which rows are showing on the left; on the right Rows per page,
// "Page N of M" and first, previous, next and last page buttons. `pageCount` is in lib/paging.ts.
const pageSizes = [10, 20, 30, 40, 50]

export function TablePagination({
  page,
  pageSize,
  total,
  onPage,
  onPageSize,
}: {
  page: number
  pageSize: number
  total: number
  onPage: (page: number) => void
  onPageSize?: (size: number) => void
}) {
  const pages = pageCount(total, pageSize)
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground tabular-nums">
        Showing {from}-{to} of {total}
      </p>
      <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-3">
        {onPageSize && (
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium">Rows per page</span>
            <Select value={String(pageSize)} onValueChange={(value) => onPageSize(Number(value))}>
              <SelectTrigger className="w-20" aria-label="Rows per page">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizes.map((size) => (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <span className="text-sm font-medium tabular-nums">
          Page {page} of {pages}
        </span>
        <div className="flex items-center gap-3">
          <Button type="button" variant="outline" size="icon" aria-label="Go to first page" disabled={page <= 1} onClick={() => onPage(1)}>
            <IconChevronsLeft />
          </Button>
          <Button type="button" variant="outline" size="icon" aria-label="Go to previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            <IconChevronLeft />
          </Button>
          <Button type="button" variant="outline" size="icon" aria-label="Go to next page" disabled={page >= pages} onClick={() => onPage(page + 1)}>
            <IconChevronRight />
          </Button>
          <Button type="button" variant="outline" size="icon" aria-label="Go to last page" disabled={page >= pages} onClick={() => onPage(pages)}>
            <IconChevronsRight />
          </Button>
        </div>
      </div>
    </div>
  )
}
