// GENERATED from packages/shared/src/read-json.ts. Do not edit this copy: change the shared file, then run `node scripts/sync-shared.mjs`.
// Reads a request's JSON body, refusing one that is too big. The size is counted from the bytes that actually arrive, not from the Content-Length
// label, which a sender can leave out or get wrong. A body over the limit is cancelled as soon as it passes it, so a huge one is never held in memory.
export type JsonRead = { ok: true; value: unknown } | { ok: false; status: 400 | 413 }

export async function readJsonLimited(request: Request, maxBytes: number): Promise<JsonRead> {
  const label = Number(request.headers.get("content-length"))
  if (Number.isFinite(label) && label > maxBytes) return { ok: false, status: 413 }
  if (!request.body) return { ok: false, status: 400 }
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined)
      return { ok: false, status: 413 }
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(total)
  let at = 0
  for (const chunk of chunks) {
    bytes.set(chunk, at)
    at += chunk.byteLength
  }
  try {
    return { ok: true, value: JSON.parse(new TextDecoder().decode(bytes)) }
  } catch {
    return { ok: false, status: 400 }
  }
}
