"use client"

import * as React from "react"
import { IconEye, IconEyeOff } from "@tabler/icons-react"

import { cn } from "@/lib/utils"
import { useResetState } from "@/lib/use-reset-state"
import { Button } from "@/ui/button"
import { Input } from "@/ui/input"

// A password field with an eye button to show or hide what is typed. It starts hidden.
export function PasswordInput({ className, ...props }: Omit<React.ComponentProps<typeof Input>, "type">) {
  const empty = props.value === "" || props.value === undefined
  const [visible, setVisible] = useResetState(false, empty)
  // A password always starts hidden: when the field is emptied (a dialog opening, a form being cleared) it goes back to hidden, and it is
  // hidden again when the person leaves the field's form by switching tabs or windows.
  React.useEffect(() => {
    const hide = () => {
      if (document.visibilityState === "hidden") setVisible(false)
    }
    document.addEventListener("visibilitychange", hide)
    return () => document.removeEventListener("visibilitychange", hide)
  }, [setVisible])
  // The button is centred with inset-y-0 and my-auto, not a translate: the base button nudges itself 1px down while pressed with a translate, which
  // would replace a -50% centring translate, so the button jumped out from under the pointer and the click was lost.
  return (
    <span className="relative block">
      <Input {...props} type={visible ? "text" : "password"} className={cn("pr-9", className)} />
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="absolute inset-y-0 right-1.5 my-auto text-muted-foreground"
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? <IconEyeOff /> : <IconEye />}
      </Button>
    </span>
  )
}
