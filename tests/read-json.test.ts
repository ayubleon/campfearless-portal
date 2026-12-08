import { describe, expect, it } from "vitest"

import { readJsonLimited } from "@/lib/read-json"

const post = (body: BodyInit | null, headers: Record<string, string> = {}) => new Request("https://example.test/api", { method: "POST", body, headers })
const chunked = (parts: string[], headers: Record<string, string> = {}) => {
  const encoder = new TextEncoder()
  return new Request("https://example.test/api", {
    method: "POST",
    headers,
    duplex: "half",
    body: new ReadableStream({
      start(controller) {
        for (const part of parts) controller.enqueue(encoder.encode(part))
        controller.close()
      },
    }),
  } as RequestInit)
}

describe("readJsonLimited", () => {
  it("reads a normal body", async () => {
    expect(await readJsonLimited(post(JSON.stringify({ a: 1 })), 100)).toEqual({ ok: true, value: { a: 1 } })
  })

  it("refuses a body that says it is too big", async () => {
    expect(await readJsonLimited(post("{}", { "content-length": "5000" }), 100)).toEqual({ ok: false, status: 413 })
  })

  it("refuses a big body that leaves the size label out (sent in pieces, no Content-Length)", async () => {
    const request = chunked([`{"x":"`, "y".repeat(200), `"}`])
    expect(request.headers.get("content-length")).toBeNull()
    expect(await readJsonLimited(request, 100)).toEqual({ ok: false, status: 413 })
  })

  it("refuses a big body whose label says it is small", async () => {
    expect(await readJsonLimited(chunked([`{"x":"`, "y".repeat(200), `"}`], { "content-length": "10" }), 100)).toEqual({ ok: false, status: 413 })
  })

  it("accepts a body exactly at the limit and refuses one byte over", async () => {
    const exact = JSON.stringify({ a: "x".repeat(10) })
    expect((await readJsonLimited(post(exact), exact.length)).ok).toBe(true)
    expect(await readJsonLimited(post(exact), exact.length - 1)).toEqual({ ok: false, status: 413 })
  })

  it("counts bytes, not characters, so accented text cannot slip past", async () => {
    const text = JSON.stringify({ a: "é".repeat(60) }) // 60 characters but 120 bytes
    expect(await readJsonLimited(post(text), 100)).toEqual({ ok: false, status: 413 })
  })

  it("answers 400 for a body that is empty or is not JSON", async () => {
    expect(await readJsonLimited(post(null), 100)).toEqual({ ok: false, status: 400 })
    expect(await readJsonLimited(post("not json"), 100)).toEqual({ ok: false, status: 400 })
  })
})
