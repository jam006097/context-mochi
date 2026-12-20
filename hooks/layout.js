// How much room the band leaves for the mochi. Pure functions only.

// Used when the app doesn't say how wide the screen is.
const DEFAULT_VIEWPORT = 80
// Gap between the mochi and the label, plus a margin at the edge.
const GUTTER = 4

// Terminal columns: emoji outside the BMP take 2 cells.
export function columns(text) {
  let n = 0
  for (const ch of text) n += ch.codePointAt(0) > 0xffff ? 2 : 1
  return n
}

export function hordeSpace({ viewportColumns, label }) {
  return (viewportColumns ?? DEFAULT_VIEWPORT) - columns(label) - GUTTER
}
