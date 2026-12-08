"use client"

import * as React from "react"
import { useResetState } from "@/lib/use-reset-state"
import Image from "next/image"
import { IconEye, IconInfoCircle } from "@tabler/icons-react"
import { X } from "lucide-react"

import { FieldError, SetupCard, type FieldSpec } from "@/components/camp-setup/setup-card"
import { prepareImage, formatSize } from "@/lib/compress-image"
import { campRecord, runningCamps } from "@/lib/camp-data"
import { drawPoster, drawPosterTemplate } from "@/lib/draw-poster"
import {
  builtInPoster,
  posterHeight,
  posterPreviewName,
  posterProblem,
  posterTemplateFileName,
  posterWidth,
  type PosterZone,
  samplePosterDays,
} from "@/lib/poster-image"
import { allowedImageTypes, maxImageBytes, uploadCampImage } from "@/lib/camp-image-upload"
import { liveMode } from "@/lib/supabase"
import { Button } from "@/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { Input } from "@/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover"

// An empty address means the poster built into the welcome site.
export type PosterSettings = { image: string }

const posterFields: FieldSpec<PosterSettings>[] = [
  { key: "image", label: "Poster", format: ((value: string) => (value ? "Custom poster" : "Built-in poster")) as (value: never) => string },
]

function PosterField({ value, editing, onChange }: { value: string; editing: boolean; onChange: (value: string) => void }) {
  const input = React.useRef<HTMLInputElement>(null)
  const [error, setError] = React.useState("")
  const [note, setNote] = React.useState("")
  const [uploading, setUploading] = React.useState(false)

  const pick = async (file: File | undefined) => {
    if (!file) return
    if (liveMode ? !allowedImageTypes.includes(file.type) : !file.type.startsWith("image/")) {
      setError("Choose a PNG, JPG, WebP, GIF or AVIF image.")
      return
    }
    if (file.size > maxImageBytes) {
      setError("Choose an image under 5 MB.")
      return
    }
    setError("")
    setNote("")
    setUploading(true)
    try {
      // The shape is checked first: the name and QR code are drawn at fixed spots, so a picture of another shape would put them over the artwork.
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
      const { width, height } = bitmap
      bitmap.close()
      const problem = posterProblem(width, height)
      if (problem) {
        setError(problem)
        return
      }
      const prepared = await prepareImage(file)
      if (prepared.compressed) setNote(`Poster made smaller for visitors: ${formatSize(prepared.before)} to ${formatSize(prepared.after)}.`)
      if (!liveMode) {
        onChange(URL.createObjectURL(prepared.file))
        return
      }
      onChange(await uploadCampImage("poster", prepared.file, prepared.file.type || file.type))
    } catch (failure) {
      console.error("The poster upload failed:", failure)
      setError("The poster couldn't be uploaded. Check your connection and try again.")
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="flex flex-col gap-2 text-sm font-medium">
      <span className="flex items-center gap-1">
        Plain poster
        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" variant="ghost" size="icon-xs" aria-label="About the plain poster" className="text-muted-foreground">
              <IconInfoCircle />
            </Button>
          </PopoverTrigger>
          <PopoverContent aria-label="About the plain poster" className="w-64 text-sm" align="start" collisionPadding={16}>
            Each camper's name, the camp, its dates and a QR code are printed on this picture. Use a portrait image, about 1071 x 1521 pixels, with clear space
            for them.
          </PopoverContent>
        </Popover>
      </span>
      <div className="relative aspect-[1071/1521] w-full max-w-60 overflow-hidden rounded-2xl border bg-muted">
        <Image src={value || builtInPoster} alt="Plain poster" fill sizes="240px" unoptimized loading="eager" className="object-cover" />
      </div>
      {editing && (
        <div className="flex gap-3">
          <Button type="button" variant="outline" disabled={uploading} onClick={() => input.current?.click()}>
            {uploading ? "Uploading..." : "Replace poster"}
          </Button>
          {value && (
            <Button
              type="button"
              variant="outline"
              disabled={uploading}
              onClick={() => {
                setError("")
                setNote("")
                onChange("")
              }}
            >
              Use built-in poster
            </Button>
          )}
          <Input
            ref={input}
            type="file"
            accept={liveMode ? allowedImageTypes.join(",") : "image/*"}
            aria-label="Replace plain poster"
            tabIndex={-1}
            className="hidden"
            onChange={(event) => {
              pick(event.target.files?.[0])
              event.target.value = ""
            }}
          />
        </div>
      )}
      {note && !error && <span className="text-xs font-normal text-muted-foreground">{note}</span>}
      {error && <FieldError>{error}</FieldError>}
    </div>
  )
}

// Draws the poster the way a camper's will look: the sample name ABRAHAM and three days in a row of the camp, a new set every time it opens.
function PosterPreviewDialog({ image, onClose }: { image: string | null; onClose: () => void }) {
  const open = image !== null
  const [url, setUrl] = useResetState("", image)
  const [regions, setRegions] = React.useState<PosterZone[]>([])
  const [failed, setFailed] = useResetState(false, image)
  const [guide, setGuide] = useResetState(false, image)

  React.useEffect(() => {
    if (image === null) return
    let current = true
    const camp = campRecord(runningCamps()[0] ?? "MYF")
    const days = samplePosterDays(camp.details.campStart, camp.details.campEnd)
    drawPoster(image, { name: camp.name, ...days }, posterPreviewName)
      .then((drawn) => {
        if (current) {
          setUrl(drawn.url)
          setRegions(drawn.regions)
        }
      })
      .catch(() => {
        if (current) setFailed(true)
      })
    return () => {
      current = false
    }
  }, [image, setUrl, setFailed])

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] gap-0 p-4 sm:max-w-xl">
        <DialogHeader className="relative space-y-1 text-left">
          <DialogTitle className="text-base font-bold leading-none tracking-tight">Poster preview</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">A sample name and dates. Campers see their own.</DialogDescription>
          <Button type="button" variant="ghost" size="icon" aria-label="Close poster preview" className="absolute right-0 top-0" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </DialogHeader>
        <div className="mt-4 flex min-h-0 justify-center">
          {url ? (
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- the preview is a picture drawn in the browser (a data address), which the image component cannot fetch or resize */}
              <img src={url} alt={`Poster preview for ${posterPreviewName}`} className="max-h-[calc(100dvh-15rem)] w-auto rounded-xl border" />
              {guide && (
                <div aria-hidden className="pointer-events-none absolute inset-0">
                  {regions.map((zone) => (
                    <div
                      key={zone.id}
                      className="absolute flex items-center justify-center rounded-sm border-2 border-dashed border-white bg-black/30 text-center text-[10px] font-bold uppercase text-white"
                      style={{
                        left: `${(zone.x / posterWidth) * 100}%`,
                        top: `${(zone.y / posterHeight) * 100}%`,
                        width: `${(zone.width / posterWidth) * 100}%`,
                        height: `${(zone.height / posterHeight) * 100}%`,
                      }}
                    >
                      {zone.label}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : failed ? (
            <FieldError>The preview couldn&apos;t be drawn. Check your connection and try again.</FieldError>
          ) : (
            <div className="aspect-[1071/1521] h-[calc(100dvh-15rem)] max-h-[32rem] animate-pulse rounded-xl bg-muted" />
          )}
        </div>
        <DialogFooter className="mt-4 flex-row justify-end gap-3">
          <Button type="button" variant="outline" disabled={!url} onClick={() => setGuide((current) => !current)}>
            {guide ? "Hide guide" : "Show guide"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const link = document.createElement("a")
              link.href = drawPosterTemplate()
              link.download = posterTemplateFileName
              link.click()
            }}
          >
            Download template
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function PosterCard({
  saved,
  lastSaved,
  canEdit,
  onDirtyChange,
  onSave,
}: {
  saved: PosterSettings
  lastSaved: { by: string; at: Date }
  canEdit: boolean
  onDirtyChange: (dirty: boolean) => void
  onSave: (value: PosterSettings) => void | Promise<void>
}) {
  const [preview, setPreview] = React.useState<string | null>(null)
  return (
    <>
      <SetupCard
        title="Camper poster"
        description="The poster campers save and share after registering, with their name printed on it."
        saved={saved}
        fields={posterFields}
        saveLabel="Save poster"
        successMessage="Poster successfully saved"
        lastSaved={lastSaved}
        auditHref="/audit-log?area=camp-setup&q=Poster"
        canEdit={canEdit}
        onDirtyChange={onDirtyChange}
        onSave={onSave}
        validate={() => true}
        warnings={() => ["Campers see the new poster as soon as you save. Posters already shared are not changed."]}
        headerAction={(value) => (
          <Button type="button" variant="outline" onClick={() => setPreview(value.image || builtInPoster)}>
            <IconEye />
            Preview
          </Button>
        )}
      >
        {(settings, editing, update) => (
          <div className="grid gap-x-10 gap-y-8 md:grid-cols-2 xl:grid-cols-3">
            <section className="flex min-w-0 flex-col gap-4">
              <PosterField value={settings.image} editing={editing} onChange={(image) => update({ image })} />
            </section>
          </div>
        )}
      </SetupCard>
      <PosterPreviewDialog image={preview} onClose={() => setPreview(null)} />
    </>
  )
}
