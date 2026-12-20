// Turns a grid of colored dots into terminal cells for the Raster
// element: one braille character holds 2 dots across and 4 down.
// Pure functions only.

// The value that means "use the terminal's default color".
export const DEFAULT_COLOR = 0x01000000

export const DOTS_ACROSS = 2
export const DOTS_DOWN = 4

// Braille dot bits, indexed [y][x] inside one cell.
const DOT_BITS = [
  [0x01, 0x08],
  [0x02, 0x10],
  [0x04, 0x20],
  [0x40, 0x80],
]

const BLANK = [' ', DEFAULT_COLOR, DEFAULT_COLOR]
const BRAILLE_BASE = 0x2800

// The color most dots have (the first one seen wins a tie).
function mostCommon(counts) {
  let color = null
  let most = 0
  for (const [c, n] of counts) if (n > most) [color, most] = [c, n]
  return color
}

function cellAt(pixels, x0, y0, holes) {
  let bits = 0
  const counts = new Map()
  for (let dy = 0; dy < DOTS_DOWN; dy++) {
    for (let dx = 0; dx < DOTS_ACROSS; dx++) {
      const c = pixels[y0 + dy]?.[x0 + dx] ?? null
      if (c === null || holes.has(c)) continue
      bits |= DOT_BITS[dy][dx]
      counts.set(c, (counts.get(c) ?? 0) + 1)
    }
  }
  if (bits === 0) return BLANK
  return [String.fromCodePoint(BRAILLE_BASE + bits), mostCommon(counts), DEFAULT_COLOR]
}

// Each 2×4 block of pixels (null = empty) becomes one braille character,
// painted in the color most of its dots have. A braille cell has only one
// color, so colors listed in `unlit` are left as unlit dots: a dent.
export function toCells(pixels, { unlit = [] } = {}) {
  const holes = new Set(unlit)
  const width = Math.max(0, ...pixels.map((row) => row.length))
  const rows = []
  for (let y0 = 0; y0 < pixels.length; y0 += DOTS_DOWN) {
    const row = []
    for (let x0 = 0; x0 < width; x0 += DOTS_ACROSS) row.push(cellAt(pixels, x0, y0, holes))
    rows.push(row)
  }
  return rows
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

// A Raster's bytes always come in twelves (three uint32 per cell), so the
// length is a multiple of 3 and no '=' padding is ever needed.
function base64(bytes) {
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2]
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63]
  }
  return out
}

// The packed string a Raster takes: three uint32 per cell, little-endian.
export function packCells(cells) {
  const numbers = cells.flat().flatMap(([ch, fg, bg]) => [ch.codePointAt(0), fg, bg])
  return base64(new Uint8Array(Uint32Array.from(numbers).buffer))
}

// The size and cells a Raster element takes.
export function toRaster(cells) {
  return { columns: cells[0]?.length ?? 0, rows: cells.length, cells: packCells(cells) }
}
