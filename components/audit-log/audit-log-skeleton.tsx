import { Card, CardContent, CardHeader } from "@/ui/card"
import { Skeleton } from "@/ui/skeleton"

export function AuditLogSkeleton() {
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6" aria-busy="true" aria-label="Loading audit log">
      <Card className="min-w-0">
        <CardHeader className="gap-1">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-full max-w-96" />
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-(--control-h) w-full" />
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="h-(--control-h) w-32" />
              ))}
            </div>
          </div>
          <div className="overflow-hidden rounded-2xl border">
            <div className="h-9 border-b bg-muted/50" />
            {Array.from({ length: 10 }, (_, index) => (
              <div key={index} className="flex items-center gap-4 border-b px-4 py-3 last:border-b-0">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-5 w-28 rounded-full" />
                <Skeleton className="hidden h-4 flex-1 md:block" />
                <Skeleton className="h-4 w-10" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
