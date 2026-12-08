import { Card, CardContent, CardHeader } from "@/ui/card"
import { Skeleton } from "@/ui/skeleton"

// The three folded cards under the summary (Automated checks, Manual verification, Backups). They open folded while everything is
// working, which is how the page almost always loads, so the outline shows them folded: a title, a description and a count.
const foldedCardCount = 3

function FoldedCardSkeleton() {
  return (
    <Card className="min-w-0 gap-0">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-full max-w-80" />
            <Skeleton className="h-4 w-48 sm:hidden" />
            <Skeleton className="mt-1 h-6 w-24 rounded-full" />
          </div>
          <Skeleton className="size-5 shrink-0" />
        </div>
      </CardHeader>
    </Card>
  )
}

export function SystemHealthSkeleton() {
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6" aria-busy="true" aria-label="Loading system health">
      <Card className="min-w-0">
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-2">
            <Skeleton className="h-6 w-56 max-w-full" />
            <Skeleton className="h-4 w-44" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-(--control-h) w-36" />
            <Skeleton className="h-(--control-h) w-28" />
          </div>
        </CardContent>
      </Card>
      {Array.from({ length: foldedCardCount }, (_, index) => (
        <FoldedCardSkeleton key={index} />
      ))}
    </main>
  )
}
