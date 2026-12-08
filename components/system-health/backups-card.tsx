"use client"

import * as React from "react"
import { X } from "lucide-react"
import { toast } from "sonner"

import { LoadingButton } from "@/components/common/loading-button"
import { PasswordInput } from "@/components/auth/password-input"
import { SettingRow } from "@/components/common/setting-row"
import { ApiError, logEvent, rpcCall } from "@/lib/api"
import { expectShape, lastBackupShape } from "@/lib/answer-shapes"
import { backupFileName, backupXlsx, collectBackup, type BackupFormat } from "@/lib/backup"
import { backUpNow, totalRows, type CloudBackupResult } from "@/lib/backup-now"
import { saveCloudCopy } from "@/lib/backup-copy"
import { backupZip } from "@/lib/full-backup"
import { collectFullBackup } from "@/lib/full-backup-browser"
import { formatDateTime } from "@/lib/format"
import { currentUser } from "@/lib/session"
import { signInProblem } from "@/lib/sign-in-error"
import { liveMode, supabase } from "@/lib/supabase"
import { captchaOptions } from "@/lib/turnstile"
import { useAction } from "@/lib/use-action"
import { useResetState } from "@/lib/use-reset-state"
import { turnstileSlowMessage, useTurnstile } from "@/lib/use-turnstile"
import { Button } from "@/ui/button"
import { CollapsibleCard, SummaryBadge } from "@/components/system-health/collapsible-card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"

// The Backups card on System health: both ways to take a copy of everything. Only the Super admin role has the download-backup permission, and it is the
// same role that can open System health, so the page shows this card only to people who can use it.
export function BackupsCard() {
  const { last, loaded, setLast } = useLastBackup()
  const lastLine = !loaded ? (
    "Checking the last backup..."
  ) : last ? (
    <>
      Last backup: <strong className="text-foreground">{formatDateTime(last.at)}</strong>
    </>
  ) : (
    "No backup has been taken yet."
  )
  return (
    <CollapsibleCard
      title="Backups"
      description="A full copy of every record, including medical notes"
      summary={<SummaryBadge status={last ? "Working" : loaded ? "Needs a look" : ""}>{lastLine}</SummaryBadge>}
      defaultOpen={false}
      contentClassName="flex flex-col"
    >
      {/* The badge keeps to the date; what kind of backup it was and who took it are shown once the card is open. */}
      {last && <p className="pb-3 text-sm text-muted-foreground">{last.format ? `${last.format} by ${last.by}` : `Taken by ${last.by}`}</p>}
      <LocalBackupRow onBackedUp={setLast} />
      {liveMode && <CloudBackupRow onBackedUp={setLast} />}
    </CollapsibleCard>
  )
}

// Local backup (the download-backup permission, which only the Super admin role has): a copy of everything in the system as a zip (to restore from) or an Excel file (to read) on this computer. The account password is asked
// first, because the file holds children's names, phone numbers and medical notes. Each download is written to the audit log.
type LastBackup = { at: Date; by: string; format: string } | null
// What the audit entry says for a backup made by the Back up now button, so the card can show it as the last backup straight away.
// Back up now is logged as its own action ("Cloud backup made", migration 0076), labelled "Cloud backup" by the database, so its note only
// says how it was made. The Last backup line reads the two together, the way last_backup() returns it.
const cloudBackupNote = "Made on demand"
const cloudBackupSummary = "Cloud backup made on demand"
let rememberedBackup: LastBackup = null // demo mode has no database to ask, so the last backup is kept here for the session

// The most recent backup of either kind, as the database's audit entry records it (a download to this computer or a backup made in the cloud storage).
function useLastBackup() {
  const [last, setLast] = React.useState<LastBackup>(rememberedBackup)
  const [loaded, setLoaded] = React.useState(!liveMode)

  React.useEffect(() => {
    if (!liveMode) return
    void Promise.resolve(rpcCall("last_backup")).then(
      ({ data }) => {
        try {
          const answer = expectShape<{ ok: boolean; at?: string | null; by?: string | null; summary?: string | null }>("The last backup", lastBackupShape, data)
          if (answer.ok && answer.at) setLast({ at: new Date(answer.at), by: answer.by ?? "", format: answer.summary ?? "" })
        } catch {
          // expectShape has already logged what was wrong; the card then says no backup is known, and nothing else depends on it.
        }
        setLoaded(true)
      },
      () => setLoaded(true)
    )
  }, [])

  const rememberAndSet = (done: NonNullable<LastBackup>) => {
    rememberedBackup = done
    setLast(done)
  }
  return { last, loaded, setLast: rememberAndSet }
}

function LocalBackupRow({ onBackedUp }: { onBackedUp: (done: NonNullable<LastBackup>) => void }) {
  const [open, setOpen] = React.useState(false)
  return (
    <SettingRow title="Local backup" description="Save a copy to this device">
      <Button variant="outline" onClick={() => setOpen(true)}>
        Download backup
      </Button>
      <BackupDialog open={open} onOpenChange={setOpen} onDone={onBackedUp} />
    </SettingRow>
  )
}

// "Back up now": the server makes a complete backup and keeps it in the private cloud storage. The same job runs by itself every Sunday,
// so pressing this also shows that the automatic one can work. What it made is shown right under the button, so it can be read and checked.
function CloudBackupRow({ onBackedUp }: { onBackedUp: (done: NonNullable<LastBackup>) => void }) {
  const [result, setResult] = React.useState<CloudBackupResult | null>(null)
  const { pending, run } = useAction()

  const backUp = async () => {
    setResult(null)
    await run(async () => {
      const answer = await backUpNow()
      if ("problem" in answer) throw new ApiError(answer.problem)
      setResult(answer.result)
      void logEvent("Cloud backup made", "sensitive", cloudBackupNote)
      onBackedUp({ at: new Date(), by: currentUser.name, format: cloudBackupSummary })
      toast.success("Backup saved to the cloud storage")
    }, "make the backup")
  }

  return (
    <SettingRow
      title="Cloud backup"
      description={
        result ? (
          <>
            Saved <strong className="text-foreground">{result.key}</strong> in {result.seconds} seconds: {totalRows(result.rows).toLocaleString()} records,{" "}
            {(result.bytes / 1_000_000).toFixed(1)} MB{result.missingFiles.length ? `. ${result.missingFiles.length} picture(s) could not be added.` : "."}
          </>
        ) : (
          "Save a backup to cloud storage. Runs automatically every Sunday."
        )
      }
    >
      <LoadingButton variant="outline" pending={pending} loadingLabel="Backing up..." onClick={backUp}>
        Back up now
      </LoadingButton>
    </SettingRow>
  )
}

function BackupDialog({
  open,
  onOpenChange,
  onDone,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone: (last: NonNullable<LastBackup>) => void
}) {
  const [fileFormat, setFileFormat] = useResetState<BackupFormat>("full", open)
  const [password, setPassword] = useResetState("", open)
  const { pending, run } = useAction()
  const check = useTurnstile()

  const submit = async () => {
    if (
      !(await run(async () => {
        if (liveMode) {
          // The password is checked by signing in with it, as the change-password form does.
          const token = await check.waitForToken()
          if (check.enabled && !token) throw new ApiError(turnstileSlowMessage)
          const { error: wrong } = await supabase!.auth.signInWithPassword({ email: currentUser.email, password, options: captchaOptions(token) })
          check.reset()
          if (wrong) throw new ApiError(signInProblem(wrong, "That password is wrong."))
        }
        const now = new Date()
        const readable = await collectBackup(currentUser.name, now)
        const excel = fileFormat === "excel"
        const full = excel ? null : await collectFullBackup(currentUser.name, readable.lists, now)
        const readableExcel = await backupXlsx(readable)
        const blob = full ? new Blob([backupZip(full, new Uint8Array(await readableExcel.arrayBuffer()))], { type: "application/zip" }) : readableExcel
        const link = document.createElement("a")
        link.href = URL.createObjectURL(blob)
        link.download = backupFileName(full ? "zip" : "xlsx", now)
        link.click()
        window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
        // A real backup is also kept in the cloud storage; the demo has none. The download above has happened either way.
        const cloudProblem = full && liveMode ? await saveCloudCopy(blob) : undefined
        const label = full ? "Complete backup" : "Excel"
        void logEvent("Backup downloaded", "sensitive", cloudProblem === null ? `${label}, copy saved to the cloud storage` : label)
        onDone({ at: now, by: currentUser.name, format: label })
        if (full?.missingFiles.length)
          toast.warning(
            `The backup is saved, but ${full.missingFiles.length} picture${full.missingFiles.length === 1 ? "" : "s"} could not be added. The README inside lists them.`
          )
        if (cloudProblem) toast.warning(`Downloaded to this computer. ${cloudProblem}`)
        else if (cloudProblem === null) toast.success("A copy was also saved to the cloud storage")
      }, "download the backup"))
    )
      return
    onOpenChange(false)
    toast.success("Backup successfully downloaded")
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="gap-4 p-4 sm:max-w-lg sm:p-6">
        <DialogHeader className="relative space-y-1 text-left">
          <DialogTitle className="text-base font-bold leading-none tracking-tight">Download a backup</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            The file holds every camper, payment and staff record, including medical notes. Keep it somewhere safe and delete old copies.
          </DialogDescription>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close backup dialog"
            className="absolute right-0 top-0"
            onClick={() => onOpenChange(false)}
          >
            <X className="size-4" />
          </Button>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 text-sm font-medium">
            File type
            <div className="flex gap-3">
              <Button type="button" variant={fileFormat === "full" ? "default" : "outline"} onClick={() => setFileFormat("full")}>
                Complete backup
              </Button>
              <Button type="button" variant={fileFormat === "excel" ? "default" : "outline"} onClick={() => setFileFormat("excel")}>
                Excel only
              </Button>
            </div>
            <p className="text-sm font-normal text-muted-foreground">
              {fileFormat === "full"
                ? "A zip with everything in the system, the pictures and an Excel copy. This is the one that can be restored into a new project. A second copy is kept in the cloud storage."
                : "One sheet for each list. Easy to read and search, but it cannot be restored."}
            </p>
          </div>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Your password
            <PasswordInput autoComplete="current-password" className="bg-input/50" value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
        </div>
        {liveMode && check.widget}
        <DialogFooter className="-mx-4 -mb-4 mt-4 shrink-0 flex-row justify-end gap-3 px-4 py-4 sm:-mx-6 sm:-mb-6 sm:mt-6 sm:px-6">
          <Button variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <LoadingButton pending={pending} loadingLabel="Preparing..." disabled={password === ""} onClick={submit}>
            Download backup
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
