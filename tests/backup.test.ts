import readXlsxFile from "read-excel-file/browser"
import { describe, expect, it } from "vitest"
import { backupFileName, backupXlsx, cellText, sheetOf } from "@/lib/backup"

describe("backup sheets", () => {
  it("writes empty values as blank and lists of text joined", () => {
    expect(cellText(null)).toBe("")
    expect(cellText(undefined)).toBe("")
    expect(cellText(["a", "b"])).toBe("a; b")
    expect(cellText(12)).toBe("12")
    expect(cellText(false)).toBe("false")
  })
  it("keeps nested records exact as JSON", () => {
    expect(cellText({ a: 1 })).toBe('{"a":1}')
    expect(cellText([{ a: 1 }])).toBe('[{"a":1}]')
  })
  it("uses every field that appears in any row, in the order first seen", () => {
    const sheet = sheetOf([
      { name: "A", age: 14 },
      { name: "B", church: "X" },
    ])
    expect(sheet.columns).toEqual(["name", "age", "church"])
    expect(sheet.body).toEqual([
      ["A", "14", ""],
      ["B", "", "X"],
    ])
  })
  it("gives an empty list no rows", () => {
    expect(sheetOf([])).toEqual({ columns: [], body: [] })
  })
  it("writes one Excel sheet per list, with the field names as the heading row and an empty list as one sheet with a placeholder heading", async () => {
    const data = {
      createdAt: "2026-10-31",
      createdBy: "John Doe",
      lists: {
        campers: [
          { name: "Ann", age: 16 },
          { name: "Ben", church: "X" },
        ],
        campuses: [],
      },
    }
    const sheets = (await readXlsxFile(await backupXlsx(data))) as unknown as { sheet: string; data: unknown[][] }[]
    expect(sheets.map((sheet) => sheet.sheet)).toEqual(["campers", "campuses"])
    expect(sheets[0].data).toEqual([
      ["name", "age", "church"],
      ["Ann", "16", null],
      ["Ben", null, "X"],
    ])
    expect(sheets[1].data).toEqual([["(empty)"]])
  })
  it("names the file with the date and time", () => {
    expect(backupFileName("xlsx", new Date(2026, 9, 31, 14, 5))).toBe("camp-fearless-backup-2026-10-31-1405.xlsx")
    expect(backupFileName("zip", new Date(2026, 9, 31, 14, 5))).toBe("camp-fearless-backup-2026-10-31-1405.zip")
  })
})
