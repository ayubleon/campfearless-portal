// The public status page (Instatus) that watches the registration site and the portal from outside, so it still answers when they are down.
// Set NEXT_PUBLIC_STATUS_PAGE_URL when it moves, for example to the organisation's own address.
export const statusPageUrl = process.env.NEXT_PUBLIC_STATUS_PAGE_URL || "https://campfearless.instatus.com"
