// The portal opens in dark mode. A theme saved in this browser (by the switch in the header) wins; anything else, or storage the browser blocks, is dark.
export const portalThemeKey = "theme"
export const defaultPortalTheme = "dark"

// Runs before first paint (in the root layout's head), so the saved theme never flashes the wrong colours.
export const portalThemeScript = `try{var t=localStorage.getItem(${JSON.stringify(portalThemeKey)});if(t!=='light'&&t!=='dark')t=${JSON.stringify(defaultPortalTheme)};document.documentElement.classList.add(t)}catch(e){document.documentElement.classList.add(${JSON.stringify(defaultPortalTheme)})}`
