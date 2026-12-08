import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const fake = vi.hoisted(() => ({ logEvent: vi.fn(), toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock("@/lib/api", () => ({ logEvent: fake.logEvent }))
vi.mock("sonner", () => ({ toast: fake.toast }))

import { shareSummaryImage } from "@/components/dashboard/summary-image"

const image = {
  canvas: { toBlob: (done: BlobCallback, type?: string) => done(new Blob(["image"], { type })) },
  createdAt: new Date(2026, 11, 2, 9, 30),
}

describe("sharing the summary image", () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => vi.unstubAllGlobals())

  it("opens the share sheet with the image attached and logs it", async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal("navigator", { canShare: () => true, share })
    await shareSummaryImage(image, "MYF · December 2026")
    const [{ files }] = share.mock.calls[0]
    expect(files[0].name).toBe("camp-fearless-quick-summary-myf-december-2026-2026-12-02-0930.jpg")
    expect(files[0].type).toBe("image/jpeg")
    expect(fake.logEvent).toHaveBeenCalledWith("Summary image downloaded", "campers", "MYF · December 2026 (shared)")
  })

  it("copies the image instead when the browser can't share files", async () => {
    const write = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal("navigator", { canShare: () => false, clipboard: { write } })
    vi.stubGlobal(
      "ClipboardItem",
      class {
        constructor(public items: Record<string, Promise<Blob>>) {}
      }
    )
    await shareSummaryImage(image, "All camps · December 2026")
    expect(write).toHaveBeenCalledOnce()
    expect(fake.toast.success).toHaveBeenCalledWith("Summary image copied. Paste it into a chat to share it.")
    expect(fake.logEvent).toHaveBeenCalledWith("Summary image downloaded", "campers", "All camps · December 2026 (shared)")
  })

  it("says nothing and logs nothing when the share sheet is closed without picking an app", async () => {
    vi.stubGlobal("navigator", { canShare: () => true, share: vi.fn().mockRejectedValue(new DOMException("Cancelled", "AbortError")) })
    await shareSummaryImage(image, "MYF · December 2026")
    expect(fake.toast.error).not.toHaveBeenCalled()
    expect(fake.logEvent).not.toHaveBeenCalled()
  })

  it("shows an error when the browser can neither share nor copy", async () => {
    vi.stubGlobal("navigator", {})
    await shareSummaryImage(image, "MYF · December 2026")
    expect(fake.toast.error).toHaveBeenCalledWith("Failed to share image. Something went wrong on our end. Please try again.")
    expect(fake.logEvent).not.toHaveBeenCalled()
  })
})
