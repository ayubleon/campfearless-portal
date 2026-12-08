export function statusClass(status: string) {
  if (
    status === "Checked in" ||
    status === "Active link" ||
    status === "Can sign in" ||
    status === "Waived" ||
    status === "Matched" ||
    status === "Verified" ||
    status === "Walk-in" ||
    status === "Open" ||
    status === "Working" ||
    status === "This device"
  )
    return "border-transparent bg-status-checked-in text-status-checked-in-foreground"
  if (status === "Registered") return "border-transparent bg-status-registered text-status-registered-foreground"
  if (status === "Paused" || status === "Dates needed" || status === "Needs a look") return "border-transparent bg-status-paused text-status-paused-foreground"
  if (status === "Flagged" || status === "Short" || status === "Over" || status === "Broken")
    return "border-transparent bg-status-flagged text-status-flagged-foreground"
  if (status === "Scheduled" || status === "Invite pending" || status === "In advance")
    return "border-transparent bg-status-scheduled text-status-scheduled-foreground"
  return "rounded-full border-2 border-border bg-muted text-muted-foreground"
}
