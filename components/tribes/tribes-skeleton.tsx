import { EditionLineSkeleton, TabsBarSkeleton } from "@/components/common/skeleton-parts"
import { Skeleton } from "@/ui/skeleton"

// The tribe cards fit about five to a row; camps usually run four to six tribes.
const tribeCardCount = 5
const tableRows = 10

export function TribesSkeleton() {
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6" aria-busy="true" aria-label="Loading tribes">
      <EditionLineSkeleton />
      <div className="flex flex-col gap-6">
        <TabsBarSkeleton tabs={2} />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-5 w-full max-w-64" />
            <Skeleton className="h-4 w-full max-w-48" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-(--control-h) w-28" />
            <Skeleton className="h-(--control-h) w-32" />
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3">
            {Array.from({ length: tribeCardCount }, (_, index) => (
              <Skeleton key={index} className="h-28 w-full" />
            ))}
          </div>
          <Skeleton className="h-4 w-56" />
        </div>
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-(--control-h) w-full max-w-md" />
            <Skeleton className="h-(--control-h) w-36" />
          </div>
          <div className="overflow-hidden rounded-2xl border">
            <div className="h-9 border-b bg-muted/50" />
            {Array.from({ length: tableRows }, (_, index) => (
              <div key={index} className="flex items-center gap-4 border-b px-4 py-3 last:border-b-0">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-14" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="ml-auto h-4 w-10" />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-(--control-h) w-56" />
          </div>
        </div>
      </div>
    </main>
  )
}
