import readXlsxFile from "read-excel-file/browser"
import { describe, expect, it } from "vitest"

import { reportXlsx } from "@/lib/report-xlsx"

describe("Excel report export", () => {
  it("writes the title block above the table", async () => {
    const meta = {
      title: "MYF December 2026",
      edition: "December 2026",
      camp: "MYF",
      filters: "None, all records",
      generatedBy: "John Doe",
      generatedAt: "27/10/26, 06:50 PM",
    }
    const blob = await reportXlsx(meta, ["Camper", "Age"], [["Ann Njeri\n0710", "16"]], ["Age"])
    const sheets = await readXlsxFile(blob)
    const rows = (sheets as unknown as { data: unknown[][] }[])[0].data
    expect(rows[0][0]).toBe("Camp Fearless")
    expect(rows[1][0]).toBe("MYF December 2026")
    expect(String(rows[2][0])).toContain("Records: 1")
    expect(rows[6]).toEqual(["Camper", "Age"])
    expect(rows[7][0]).toBe("Ann Njeri\n0710")
  })
})
