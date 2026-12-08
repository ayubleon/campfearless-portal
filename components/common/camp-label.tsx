import { Badge } from "@/ui/badge"
import { cn } from "@/lib/utils"

// The one look for a camp (MYF, MYA, or Both for a facilitator serving both) wherever it sits beside a name with no column of its own, such as a
// list in a dialog. Plain outline, no colour: the camp is a fact about the person, not a status. Tables that already have a Camp column keep plain text.
// The fixed width lines the labels up in a column; "Both" is longer than the rest and takes the room it needs.
export function CampLabel({ camp, className }: { camp: string; className?: string }) {
  return (
    <Badge variant="outline" className={cn("min-w-11 text-xs", className)} aria-label={`${camp} camp`}>
      {camp}
    </Badge>
  )
}
