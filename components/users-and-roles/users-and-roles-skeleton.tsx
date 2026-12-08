import { TabsBarSkeleton } from "@/components/common/skeleton-parts"
import { Card, CardAction, CardContent, CardHeader } from "@/ui/card"
import { Skeleton } from "@/ui/skeleton"

function TableCardSkeleton({ rows, action }: { rows: number; action?: boolean }) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-full max-w-72" />
        {action && (
          <CardAction>
            <Skeleton className="h-(--control-h) w-24" />
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <div className="overflow-hidden rounded-2xl border">
          <div className="h-9 border-b bg-muted/50" />
          {Array.from({ length: rows }, (_, index) => (
            <div key={index} className="flex items-center gap-4 border-b px-4 py-3 last:border-b-0">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="hidden h-4 flex-1 md:block" />
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-4 w-10" />
              <Skeleton className="size-8" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

export function UsersAndRolesSkeleton() {
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6" aria-busy="true" aria-label="Loading users and roles">
      <TabsBarSkeleton tabs={3} />
      <TableCardSkeleton rows={7} action />
    </main>
  )
}
