import { supabase } from "@/lib/supabase"

// Pictures staff upload in Camp setup (a camp's welcome image, the poster). One place decides what is accepted and how it is stored, so the two screens
// that upload cannot drift apart.
export const maxImageBytes = 5 * 1024 * 1024
// What the database storage accepts. SVG is left out on purpose: an SVG can carry scripts.
export const allowedImageTypes = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"]
// A stored picture never changes (a new upload gets a new name), so browsers may keep it for a year.
export const imageCacheControl = `${60 * 60 * 24 * 365}`
const imageBucket = "camp-images"

// Stores the picture in Supabase Storage, inside `folder`, and returns the public address the pages keep. Throws with the storage service's own reason when it
// refuses, so the screen can log the cause and show its friendlier message.
export async function uploadCampImage(folder: string, file: Blob, type: string): Promise<string> {
  if (!supabase) throw new Error("Supabase isn't connected.")
  const extension = type === "image/jpeg" ? "jpg" : type.replace("image/", "")
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`
  const { error } = await supabase.storage.from(imageBucket).upload(path, file, { contentType: type, cacheControl: imageCacheControl })
  if (error) throw new Error(error.message)
  return supabase.storage.from(imageBucket).getPublicUrl(path).data.publicUrl
}
