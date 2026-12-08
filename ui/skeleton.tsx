// GENERATED from packages/shared/ui/skeleton.tsx. Do not edit this copy: change the shared file, then run `node scripts/sync-shared.mjs`.
import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="skeleton" className={cn("animate-pulse rounded-2xl bg-muted", className)} {...props} />
}

export { Skeleton }
