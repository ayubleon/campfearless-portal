import { describe, expect, it } from "vitest"

import { toTitleCase } from "@/lib/validation"
import { titleCaseExamples } from "../../../supabase/tests/helpers/title-case-examples"

describe("toTitleCase", () => {
  it.each(titleCaseExamples)("%j becomes %j", (input, expected) => {
    expect(toTitleCase(input)).toBe(expected)
  })
})
