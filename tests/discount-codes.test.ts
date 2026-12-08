import { describe, expect, it } from "vitest"

import {
  campusPasswordMessage,
  codeStatus,
  groupBatches,
  hasCampusPassword,
  randomCode,
  showCode,
  validBatchRequest,
  type DiscountCode,
} from "@/lib/discount-codes"

const code = (over: Partial<DiscountCode>): DiscountCode => ({
  id: "1",
  batchId: "b1",
  edition: "December 2026",
  campus: "Karen",
  code: "K7TQ9MX3",
  percent: 100,
  createdAt: new Date(2026, 10, 1),
  voided: false,
  usedAt: null,
  usedBy: null,
  usedCamp: null,
  ...over,
})

describe("discount codes", () => {
  it("shows a code in two groups of four", () => {
    expect(showCode("K7TQ9MX3")).toBe("K7TQ-9MX3")
  })
  it("works out a code's status: used wins over voided", () => {
    expect(codeStatus(code({}))).toBe("Unused")
    expect(codeStatus(code({ voided: true }))).toBe("Voided")
    expect(codeStatus(code({ usedAt: new Date(), voided: true }))).toBe("Used")
  })
  it("groups codes into batches, newest first, with counts", () => {
    const batches = groupBatches([
      code({ id: "1", code: "BBBBBBBB" }),
      code({ id: "2", code: "AAAAAAAA", usedAt: new Date(), usedBy: "Jane" }),
      code({ id: "3", code: "CCCCCCCC", voided: true }),
      code({ id: "4", batchId: "b2", campus: "Kisumu", percent: 50, createdAt: new Date(2026, 10, 5), code: "DDDDDDDD" }),
    ])
    expect(batches.map((batch) => batch.campus)).toEqual(["Kisumu", "Karen"])
    expect(batches[1]).toMatchObject({ used: 1, voided: 1, unused: 1 })
    expect(batches[1].codes.map((c) => c.code)).toEqual(["AAAAAAAA", "BBBBBBBB", "CCCCCCCC"])
  })
  it("checks a request to make codes", () => {
    expect(validBatchRequest(20, 100, "Karen")).toBe("")
    expect(validBatchRequest(20, 100, "")).not.toBe("")
    expect(validBatchRequest(0, 100, "Karen")).not.toBe("")
    expect(validBatchRequest(201, 100, "Karen")).not.toBe("")
    expect(validBatchRequest(20, 0, "Karen")).not.toBe("")
    expect(validBatchRequest(20, 101, "Karen")).not.toBe("")
    expect(validBatchRequest(1.5, 50, "Karen")).not.toBe("")
  })
  it("makes eight-character codes without look-alike characters", () => {
    for (let i = 0; i < 200; i++) expect(randomCode()).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{8}$/)
  })
})

describe("the message for a campus lead", () => {
  it("has the warning, the page to open and the password on its own line", () => {
    expect(campusPasswordMessage("JUJA-4K7P-9XQ2")).toBe(
      "⚠️ For the campus lead only. Please don't share this password.\n\nRegister your campers at https://campfearless.app/discounts\nPassword: JUJA-4K7P-9XQ2"
    )
  })

  it("is for 100% batches of a campus only", () => {
    expect(hasCampusPassword("Juja", 100)).toBe(true)
    expect(hasCampusPassword("Juja", 50)).toBe(false)
    expect(hasCampusPassword("Facilitators", 100)).toBe(false)
  })
})
