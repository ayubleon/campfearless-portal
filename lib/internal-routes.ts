// Routes that only the Worker's own scheduled job may call. The Worker (worker.ts) answers 404 to any outside request for these paths and calls them itself
// when its schedule fires, so no password or secret is needed to keep them private: the only way in is from inside.
export const scheduledBackupPath = "/internal/scheduled-backup"

export const isInternalOnlyPath = (pathname: string) => pathname === "/internal" || pathname.startsWith("/internal/")
