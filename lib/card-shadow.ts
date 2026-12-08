// GENERATED from packages/shared/src/card-shadow.ts. Do not edit this copy: change the shared file, then run `node scripts/sync-shared.mjs`.
// The soft lift the registration form cards have on the public site (MYF/MYA, facilitator and campus).
export const publicCardShadow = "shadow-[0_2px_8px_-2px_rgb(0_0_0/0.025),0_1px_2px_rgb(0_0_0/0.012)]"

// A stronger lift for the cards a visitor sees first: the camp cards on the welcome page and the Find my poster cards it links to. The portal's
// welcome page preview in Camp setup uses it too, so the preview matches the site. Three faint layers (close, middle, far) instead of one dark
// one, all falling straight down and tinted warm brown rather than black, so the card looks lifted without a grey smudge around it. The card's
// own ring draws the edge, so the shadow doesn't add one.
export const welcomeCardShadow = "shadow-[0_1px_2px_rgb(40_25_10/0.06),0_3px_6px_-2px_rgb(40_25_10/0.05),0_16px_36px_-12px_rgb(40_25_10/0.07)]"
