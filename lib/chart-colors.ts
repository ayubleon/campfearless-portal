// The chart colours, written once. The three series colours in order (blue, teal, yellow) are the portal's chart palette (docs/design-rules.md, "Charts");
// the registration chart gives each of them a name for what it shows. To recolour a part of a chart, change it here and every chart that shows it follows;
// a chart that needs one different part can pass its own colour for just that part.
export const chartPalette = ["#336699", "#55C4AE", "#FFD400"]

// People who registered and never came to a camp that has closed: a neutral grey, so it reads as "gone" and not as another series.
export const noShowColor = "#E5786D"

export const registrationColors = {
  natural: chartPalette[0],
  discounted: chartPalette[1],
  walkIn: chartPalette[2],
}
