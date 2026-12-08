// Cloudflare Turnstile on sign-in (the captcha Supabase Auth can require). The site key is public and baked into the page at build time
// (NEXT_PUBLIC_TURNSTILE_SITE_KEY). With no site key the check is off and sign-in behaves exactly as before, so nothing breaks until the key is set AND
// "Enable Captcha protection" is switched on in Supabase (Authentication, Attack Protection) with the matching secret. Order matters: deploy this with the
// key first, switch Supabase on second; the other way round locks everyone out.
export const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ""
export const turnstileEnabled = turnstileSiteKey !== ""

// The portal has no "production build lost its key" mode (with no key the check is simply off), but the shared check hook asks for these two.
export const turnstileMissingKey = false
export const turnstileUnavailable = "This can't take submissions right now. Please contact the camp team and try again later."

// What a Supabase sign-in call takes as its options: the token when there is one, nothing when the check is off.
export const captchaOptions = (token: string) => (token ? { captchaToken: token } : undefined)
