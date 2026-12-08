"use client"

import { Textarea } from "@/ui/textarea"
import { phoneItemsProblem } from "@/lib/phone-items"

// The list of what a camper handed in with their phone, one item per line. Used when checking in and by the Phone tag's "Edit list".
export function PhoneItemsField({ id, value, onChange }: { id: string; value: string; onChange: (items: string) => void }) {
  const problem = phoneItemsProblem(value)
  return (
    <div className="space-y-1.5">
      <Textarea
        id={id}
        autoFocus
        aria-label="Items handed in"
        // Brand names (Oraimo, Tecno) aren't in the dictionary, so spell check would underline most lines.
        spellCheck={false}
        autoComplete="off"
        aria-invalid={problem !== null}
        aria-describedby={`${id}-hint`}
        className="min-h-32 bg-input/50 font-normal"
        placeholder={"Iphone 16\nOraimo powerbank\nWhite cable"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <p id={`${id}-hint`} className={problem ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
        {problem ?? "One item per line."}
      </p>
    </div>
  )
}
