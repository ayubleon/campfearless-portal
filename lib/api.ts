// The one place a server call is made. With Supabase connected, screens call the database inside `callApi` and throw an ApiError when the
// server refuses (a conflict, a missing permission), so the toast can say why. Without Supabase there is no server: it waits a moment, so
// the loading states can be seen, and then runs the local change on the dummy data.
import { toast } from "sonner"

import type { RpcArgList, RpcName } from "@/lib/rpc"

// A refusal from the server. `reason` is the database's own word for it ("forbidden", "conflict", ...) when it sent one.
export class ApiError extends Error {
  constructor(
    message?: string,
    readonly reason?: string
  ) {
    super(message)
  }
}

export async function callApi<T>(action: () => T | Promise<T>, delayMs = 400): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, delayMs))
  return await action()
}

// A database function answers { ok: true } or { ok: false, message }; anything else is a failed call.
export function expectOk(data: unknown, error: { message: string } | null): void {
  if (error) throw new Error(error.message)
  const answer = data as { ok?: boolean; message?: string; reason?: string } | null
  if (!answer || answer.ok !== true) throw new ApiError(answer?.message ?? "The server refused this change.", answer?.reason)
}

// Calls a database function that answers { ok, message } and throws an ApiError when it refuses. The function and its arguments are
// checked against lib/rpc.ts, so a wrong name or argument is a build error.
export async function rpcOk<F extends RpcName>(fn: F, ...[args]: RpcArgList<F>): Promise<unknown> {
  const { supabase } = await import("@/lib/supabase")
  if (!supabase) throw new Error("Supabase isn't connected.")
  const { data, error } = await supabase.rpc(fn, args ?? {})
  expectOk(data, error)
  return data
}

// Calls a database function and hands back what it answered, for the callers that read the answer themselves (the state functions, the
// registration). The same name and argument checks as rpcOk; the caller decides what a refusal means.
export async function rpcCall<F extends RpcName>(fn: F, ...[args]: RpcArgList<F>) {
  const { supabase } = await import("@/lib/supabase")
  if (!supabase) throw new Error("Supabase isn't connected.")
  return supabase.rpc(fn, args ?? {})
}

// Records that something sensitive happened (a report printed or exported, a summary image saved). With the database connected the entry
// is written there; the action itself has already happened in the browser, so a failure here only shows a warning.
export async function logEvent(
  action: "Report printed" | "Report exported" | "Summary image downloaded" | "Backup downloaded" | "Cloud backup made",
  area: "sensitive" | "campers",
  summary: string
): Promise<void> {
  const { supabase } = await import("@/lib/supabase")
  if (!supabase) return
  try {
    await rpcOk("log_event", { action, area, summary })
  } catch {
    // The action already happened, so it is not undone, but it has no audit entry: say so, so it can be noted by hand.
    toast.error("Failed to record this in the audit log. Something went wrong on our end. Please try again.")
  }
}
