// The very soft top-to-bottom gradient on the stat cards (the dashboard's charts and Quick summary, the Payments figures, the Registration trend figures, the Networks and campuses counts, the Welcome page QR box, the Tribes cards): the page's own text colour at 1.5% fades out by three quarters of the way down, so it lightens the top
// of a card in dark mode and greys it slightly in light mode. Written once so these cards stay the same.
export const softCardGradient = "bg-[linear-gradient(to_bottom,color-mix(in_oklab,var(--foreground)_1.5%,transparent),transparent_75%)]"
