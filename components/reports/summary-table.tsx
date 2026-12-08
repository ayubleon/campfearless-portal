"use client"

import { IconCopy } from "@tabler/icons-react"
import { toast } from "sonner"
import type { SummaryRow } from "@/lib/report-summaries"
import { cn } from "@/lib/utils"
import { Button } from "@/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table"

// A counting report (campus numbers, facilitators per team) drawn as a small table. The first column is text, the rest are numbers on the right.
// `copyText`, when given, adds a button that copies the same list as plain lines, ready to paste into a message.
export function SummaryTable({ columns, rows, copyText }: { columns: string[]; rows: SummaryRow[]; copyText?: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(copyText ?? "")
      toast.success("Copied")
    } catch {
      toast.error("Could not copy. Please select the text and copy it yourself.")
    }
  }
  return (
    <div className="flex flex-col gap-3 print:hidden">
      {copyText !== undefined && (
        <div className="flex justify-end">
          <Button type="button" variant="outline" onClick={copy}>
            <IconCopy />
            Copy as text
          </Button>
        </div>
      )}
      <div className="overflow-x-auto rounded-2xl border">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              {columns.map((column, index) => (
                <TableHead key={column} className={cn("whitespace-nowrap", index > 0 && "text-right")}>
                  {column}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) =>
              row.kind === "blank" ? (
                <TableRow key={index} className="h-4 hover:bg-transparent">
                  <TableCell colSpan={columns.length} className="p-0" />
                </TableRow>
              ) : (
                <TableRow key={index} className={cn("hover:bg-muted/50", row.kind === "heading" && "bg-muted/30 hover:bg-muted/30")}>
                  {row.cells.map((cell, cellIndex) => (
                    <TableCell
                      key={cellIndex}
                      className={cn(
                        "whitespace-nowrap tabular-nums",
                        cellIndex > 0 && "text-right",
                        (row.kind === "total" || row.kind === "heading") && "font-semibold"
                      )}
                    >
                      {cell}
                    </TableCell>
                  ))}
                </TableRow>
              )
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
