import * as React from "react"
import { toast } from "sonner"
import { ApiError, rpcOk as rpcCall } from "@/lib/api"
import { demoArrive } from "@/lib/demo/demo-tribes"
import { demoMoveToFacilitator } from "@/lib/demo/demo-move"
import type { MoveDraft } from "@/lib/move-to-facilitator"
import { tagNote } from "@/lib/tribes"
import { campClosedFor } from "@/lib/camp-closing"
import { liveMode } from "@/lib/supabase"
import { useAction } from "@/lib/use-action"
import { formatDateTime } from "@/lib/format"
import { asksAboutPhone, type RosterCamper } from "@/lib/roster-camper"
import { cleanPhoneItems } from "@/lib/phone-items"
import { matchesSearch, searchWithCloseMatches } from "@/lib/search-match"
import type { UndoRequest } from "@/components/dashboard/roster-dialogs"

const checkInUndoToastMs = 5000
// Only a very short search (a letter or two) reaches this many; the dialog then asks for more of the name.
export const checkInMatchLimit = 50

const itemsOf = (campers: RosterCamper[]) => Object.fromEntries(campers.flatMap((camper) => (camper.phoneTaken ? [[camper.id, camper.phoneItems]] : [])))

// What each dashboard button does (check in, exit permit, undo, cancel) and the roster changes that follow, kept apart from how the screen looks.
// Each action asks the database first (when it is connected), then updates what the screen shows; a refused action changes nothing and says why.
export function useRosterActions({
  baseCampers,
  campers,
  live,
  rpcOk,
}: {
  baseCampers: RosterCamper[]
  campers: RosterCamper[]
  live: unknown
  rpcOk: (...args: Parameters<typeof rpcCall>) => Promise<unknown>
}) {
  const [exitPermitCamper, setExitPermitCamper] = React.useState<string | null>(null)
  const [exitPermitId, setExitPermitId] = React.useState<string | null>(null)
  const [rowStatuses, setRowStatuses] = React.useState<Record<string, string>>({})
  const [checkedOutCampers, setCheckedOutCampers] = React.useState<Set<string>>(
    () => new Set(baseCampers.flatMap((camper) => (camper.status === "Checked out" ? [camper.id] : [])))
  )
  const [checkedInCampers, setCheckedInCampers] = React.useState<Set<string>>(
    () => new Set(baseCampers.flatMap((camper) => (camper.status === "Checked in" ? [camper.id] : [])))
  )
  // Who handed a phone in at check-in (the roster's Phone tag): what the server says, plus what was answered on this screen since.
  const [phoneTakenIds, setPhoneTakenIds] = React.useState<Set<string>>(() => new Set(baseCampers.flatMap((camper) => (camper.phoneTaken ? [camper.id] : []))))
  // What came with each taken phone, one item per line, kept the same way.
  const [phoneItems, setPhoneItems] = React.useState<Record<string, string>>(() => itemsOf(baseCampers))
  const [exitPermitTimes, setExitPermitTimes] = React.useState<Record<string, string>>(() =>
    Object.fromEntries(
      baseCampers
        .filter((camper) => camper.status === "Checked out")
        .map((camper) => [camper.id, camper.exitAt ? formatDateTime(new Date(camper.exitAt)) : "19/10/26, 07:10 PM"])
    )
  )
  // A fresh roster from the server replaces what was changed locally (the first one is already what the sets above start from). Done while
  // rendering, as React advises for state that follows a changed input, so the screen never shows the old local changes on the new roster.
  const [seenRoster, setSeenRoster] = React.useState(baseCampers)
  if (seenRoster !== baseCampers) {
    setSeenRoster(baseCampers)
    if (live) {
      setRowStatuses({})
      setCheckedOutCampers(new Set(baseCampers.flatMap((camper) => (camper.status === "Checked out" ? [camper.id] : []))))
      setCheckedInCampers(new Set(baseCampers.flatMap((camper) => (camper.status === "Checked in" ? [camper.id] : []))))
      setPhoneTakenIds(new Set(baseCampers.flatMap((camper) => (camper.phoneTaken ? [camper.id] : []))))
      setPhoneItems(itemsOf(baseCampers))
      setExitPermitTimes(
        Object.fromEntries(
          baseCampers
            .filter((camper) => camper.status === "Checked out")
            .map((camper) => [camper.id, camper.exitAt ? formatDateTime(new Date(camper.exitAt)) : ""])
        )
      )
    }
  }

  // Cancelled registrations leave the roster and free their spot (a demo: nothing is stored).
  const [cancelling, setCancelling] = React.useState<RosterCamper | null>(null)
  const [contactOf, setContactOf] = React.useState<RosterCamper | null>(null)
  // Undoing a check-in or a check-out changes the attendance record, so it asks first.
  const [undoing, setUndoing] = React.useState<UndoRequest | null>(null)
  const [cancelledIds, setCancelledIds] = React.useState<Set<string>>(new Set())
  // Moving a camper to the facilitators (Super admin only) asks for their team, camp and campus first.
  const [moving, setMoving] = React.useState<RosterCamper | null>(null)
  const [checkInSearch, setCheckInSearch] = React.useState("")
  const [checkInOpen, setCheckInOpen] = React.useState(false)
  // Checking in an MYF camper first asks whether they handed a phone in: the people being checked in, and which of them are asked about.
  const [phoneQuestion, setPhoneQuestion] = React.useState<{ ids: string[]; asking: string[] } | null>(null)
  // Every change goes through the server call: the button shows its loading state and the action can't run twice.
  const { pending, run } = useAction()
  const [activeId, setActiveId] = React.useState<string | null>(null)
  const statusOf = (id: string, camper: RosterCamper) => {
    if (rowStatuses[id]) return rowStatuses[id]
    const status = checkedOutCampers.has(id) ? "Checked out" : checkedInCampers.has(id) ? "Checked in" : camper.status
    // The sample records have no database to check people out when a camp closes, so the roster does it.
    return !liveMode && status === "Checked in" && campClosedFor(camper.camp) ? "Checked out" : status
  }
  // Look up by name, the camper's or the emergency contact's phone, or the M-Pesa code. Never by medical details. Every match shows (it used
  // to be the first three, so with a common name the person wanted could be missing), up to checkInMatchLimit.
  // Nothing shows until something is typed, so the popup never opens on the whole roster.
  // A name typed with a slip finds the closest names instead when nobody matches exactly (lib/search-match.ts). The results follow the
  // typing a moment behind, so each key shows in the box at once.
  const resultsSearch = React.useDeferredValue(checkInSearch)
  const checkInSearchResult = searchWithCloseMatches(
    campers.filter((camper) => resultsSearch.trim() !== "" && !cancelledIds.has(camper.id)).map((camper) => ({ camper, id: camper.id })),
    resultsSearch,
    ({ camper }) => matchesSearch(resultsSearch, [camper.name, camper.mpesaCode], [camper.phone, camper.contactPhone]),
    ({ camper }) => [camper.name]
  )
  const checkInCloseMatches = checkInSearchResult.close.length > 0
  const allCheckInMatches = checkInCloseMatches ? checkInSearchResult.close : checkInSearchResult.found
  const checkInMatches = allCheckInMatches.slice(0, checkInMatchLimit)
  const checkInMatchTotal = allCheckInMatches.length
  // The "Find camper" popup starts with an empty search each time.
  const openCheckIn = () => {
    setCheckInSearch("")
    setCheckInOpen(true)
  }
  const performCheckIn = async (ids: string[], phoneIds: string[], items: Record<string, string> = {}) => {
    if (ids.length === 1) setActiveId(ids[0])
    let note = ""
    const ok = await run(async () => {
      note = tagNote(liveMode ? await rpcOk("check_in", { ids, phone_ids: phoneIds, phone_items: items }) : { tribes: demoArrive(ids) })
      ids.forEach((id) => {
        setCheckedInCampers((current) => new Set(current).add(id))
        setRowStatuses((current) => ({ ...current, [id]: "Checked in" }))
      })
      setPhoneTakenIds((current) => new Set([...current, ...phoneIds]))
      setPhoneItems((current) => ({ ...current, ...Object.fromEntries(phoneIds.map((id) => [id, cleanPhoneItems(items[id] ?? "")])) }))
    }, "check in the camper")
    setActiveId(null)
    if (!ok) return
    announceCheckIn(ids, ids.map((id) => campers.find((camper) => camper.id === id)?.name ?? "Camper").join(", "), note)
  }
  const startCheckIn = (ids: string[]) => {
    const asking = ids.filter((id) => {
      const camper = campers.find((candidate) => candidate.id === id)
      return camper !== undefined && asksAboutPhone(camper)
    })
    if (asking.length === 0) void performCheckIn(ids, [])
    else setPhoneQuestion({ ids, asking })
  }
  const checkInRow = (id: string) => startCheckIn([id])
  const answerPhoneQuestion = async (phoneIds: string[], items: Record<string, string> = {}) => {
    if (!phoneQuestion) return
    await performCheckIn(phoneQuestion.ids, phoneIds, items)
    setPhoneQuestion(null)
  }
  const phoneQuestionCampers = (phoneQuestion?.asking ?? []).map((id) => ({ id, name: campers.find((camper) => camper.id === id)?.name ?? "Camper" }))
  const hasPhone = (id: string) => phoneTakenIds.has(id)
  const phoneItemsOf = (id: string) => (hasPhone(id) ? (phoneItems[id] ?? "") : "")
  // The Phone tag's "Edit list". Says whether it saved, so the popover only closes when it did.
  const savePhoneItems = async (camper: RosterCamper, items: string) => {
    const ok = await run(async () => {
      if (liveMode) await rpcOk("set_phone_items", { reg: camper.id, items })
      setPhoneItems((current) => ({ ...current, [camper.id]: cleanPhoneItems(items) }))
    }, "save the phone list")
    if (ok) toast.success(`${camper.name}: phone list saved`)
    return ok
  }
  // The row menu's "Phone taken" / "No phone", for a camper who is already checked in.
  const togglePhone = async (camper: RosterCamper) => {
    const taken = !hasPhone(camper.id)
    const ok = await run(
      async () => {
        if (liveMode) await rpcOk("set_phone_taken", { reg: camper.id, taken })
        // A phone taken again starts with an empty list, as the database keeps none once it is cleared.
        setPhoneItems((current) => ({ ...current, [camper.id]: "" }))
        setPhoneTakenIds((current) => {
          const next = new Set(current)
          if (taken) next.add(camper.id)
          else next.delete(camper.id)
          return next
        })
      },
      taken ? "record the phone" : "clear the phone"
    )
    if (ok) toast.success(taken ? `${camper.name}: phone taken` : `${camper.name}: no phone`)
  }
  const applyUndo = (kind: "check-in" | "check-out", id: string) => {
    setCheckedOutCampers((current) => {
      const next = new Set(current)
      next.delete(id)
      return next
    })
    setExitPermitTimes((current) => {
      const next = { ...current }
      delete next[id]
      return next
    })
    if (kind === "check-out") {
      // The camper is back on site.
      setCheckedInCampers((current) => new Set(current).add(id))
      setRowStatuses((current) => ({ ...current, [id]: "Checked in" }))
    } else {
      // The camper goes back to Registered, and the database forgets the phone with the check-in.
      setPhoneTakenIds((current) => {
        const next = new Set(current)
        next.delete(id)
        return next
      })
      setCheckedInCampers((current) => {
        const next = new Set(current)
        next.delete(id)
        return next
      })
      setRowStatuses((current) => ({ ...current, [id]: "Registered" }))
    }
  }
  const startExitPermit = (id: string) => {
    setExitPermitCamper(campers.find((camper) => camper.id === id)?.name ?? null)
    setExitPermitId(id)
  }
  const closeExitPermit = () => {
    setExitPermitCamper(null)
    setExitPermitId(null)
  }
  const confirmUndo = async () => {
    if (!undoing) return
    const { kind, camper } = undoing
    const ok = await run(
      async () => {
        if (liveMode) {
          if (kind === "check-out") await rpcOk("undo_check_out", { attendee: camper.id })
          else await rpcOk("undo_check_in", { reg: camper.id })
        }
        applyUndo(kind, camper.id)
      },
      kind === "check-out" ? "undo the check out" : "undo the check in"
    )
    if (!ok) return
    setUndoing(null)
    toast.success(kind === "check-out" ? "Check-out successfully undone" : "Check-in successfully undone")
  }
  const confirmCancel = async () => {
    if (!cancelling) return
    const ok = await run(async () => {
      if (liveMode) await rpcOk("cancel_registration", { attendee: cancelling.id })
      setCancelledIds((current) => new Set(current).add(cancelling.id))
    }, "cancel the registration")
    if (!ok) return
    setCancelling(null)
    toast.success("Registration successfully cancelled")
  }
  const confirmMove = async (draft: MoveDraft) => {
    if (!moving) return
    const ok = await run(async () => {
      if (liveMode) {
        await rpcOk("move_camper_to_facilitator", { camper: moving.id, team: draft.team, serving: draft.serving, campus: draft.campus })
        // Their camper row leaves at once; the facilitator row arrives with the roster that is read again straight after.
        setCancelledIds((current) => new Set(current).add(moving.id))
      } else demoMoveToFacilitator(moving.id, draft, statusOf(moving.id, moving))
    }, "move them to the facilitators")
    if (!ok) return
    setMoving(null)
    toast.success(`${moving.name} successfully moved to facilitators`)
  }
  const issueExitPermit = async () => {
    const camperId = exitPermitId
    if (camperId === null) return
    const issuedAt = formatDateTime(new Date())
    const ok = await run(async () => {
      if (liveMode) await rpcOk("exit_permit", { attendee: camperId })
      setCheckedInCampers((current) => {
        const next = new Set(current)
        next.delete(camperId)
        return next
      })
      setCheckedOutCampers((current) => new Set(current).add(camperId))
      setRowStatuses((current) => ({ ...current, [camperId]: "Checked out" }))
      setExitPermitTimes((current) => ({ ...current, [camperId]: issuedAt }))
    }, "check them out")
    if (!ok) return
    closeExitPermit()
    toast.success("Successfully checked out")
  }
  // Check-in happens all day, so it confirms with a toast, not a dialog: it has already taken effect, and Undo is there for a few seconds.
  const announceCheckIn = (ids: string[], attendee: string, note: string) => {
    const undo = async () => {
      if (liveMode) {
        try {
          for (const id of ids) await rpcOk("undo_check_in", { reg: id })
        } catch (error) {
          toast.error(error instanceof ApiError ? error.message : "Failed to undo the check in. Something went wrong on our end. Please try again.")
          return
        }
      }
      setCheckedInCampers((current) => {
        const next = new Set(current)
        ids.forEach((id) => next.delete(id))
        return next
      })
      setRowStatuses((current) => ({ ...current, ...Object.fromEntries(ids.map((id) => [id, "Registered"])) }))
      setPhoneTakenIds((current) => new Set([...current].filter((id) => !ids.includes(id))))
      toast.success("Camper check-in successfully cancelled")
    }
    toast.success(`${attendee} successfully checked in`, {
      description: note || undefined,
      duration: checkInUndoToastMs,
      action: { label: "Undo", onClick: undo },
    })
  }

  return {
    pending,
    activeId,
    statusOf,
    exitPermitTimes,
    cancelledIds,
    exitPermitCamper,
    cancelling,
    setCancelling,
    moving,
    setMoving,
    confirmMove,
    contactOf,
    setContactOf,
    undoing,
    setUndoing,
    checkInSearch,
    setCheckInSearch,
    checkInOpen,
    setCheckInOpen,
    checkInMatches,
    checkInMatchTotal,
    checkInCloseMatches,
    openCheckIn,
    checkInRow,
    startExitPermit,
    closeExitPermit,
    confirmUndo,
    confirmCancel,
    issueExitPermit,
    phoneQuestionCampers,
    answerPhoneQuestion,
    cancelPhoneQuestion: () => setPhoneQuestion(null),
    hasPhone,
    togglePhone,
    phoneItemsOf,
    savePhoneItems,
  }
}
