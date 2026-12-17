// Pixel-art horde for the terminal's Raster element. Pure functions only.

// The value that means "use the terminal's default color".
export const DEFAULT_COLOR = 0x01000000

export const PALETTE = {
  g: 0x7bc043, // zombie skin
  r: 0xff3030, // zombie eye
  b: 0x4a6fa5, // torn shirt
  p: 0x6b4a2b, // zombie trousers
  k: 0x3a2a1a, // survivor hair
  f: 0xf2c49b, // survivor skin
  s: 0xf4d03f, // survivor shirt
  n: 0x34495e, // survivor trousers
  w: 0xf0f0f0, // skull
  x: 0x111111, // skull eye
}

// 8 pixels tall = 4 terminal rows with half blocks. Facing right.
export const SPRITES = {
  zombie: [
    ['.gggg.', '.ggrg.', '.gggg.', 'bbbggg', '.bbb..', '.pppp.', '.p..p.', 'pp...p'],
    ['.gggg.', '.ggrg.', '.gggg.', '.bbggg', '.bbb..', '.ppp..', '..pp..', '..pp..'],
  ],
  survivor: [
    ['..kk.', '..ff.', '.sss.', 'fsssf', '.sss.', '.nn..', 'n..n.', 'n...n'],
    ['..kk.', '..ff.', '.sss.', '.sssf', 'fsss.', '.nn..', '.nn..', '..n..'],
  ],
  skull: [
    ['......', '.wwww.', 'wwwwww', 'wxwwxw', 'wwwwww', '.wxxw.', '.wwww.', '......'],
  ],
}

const HEIGHT = 8
const ZOMBIE_W = 6
const STRIDE = 7
const MAX_COLUMNS = 72
const MIN_COLUMNS = 12

export function sceneColumns(available) {
  return Math.max(MIN_COLUMNS, Math.min(MAX_COLUMNS, available))
}

function stamp(grid, sprite, x) {
  sprite.forEach((row, y) => {
    ;[...row].forEach((ch, dx) => {
      const col = x + dx
      if (ch !== '.' && col >= 0 && col < grid[y].length) grid[y][col] = PALETTE[ch]
    })
  })
}

// A grid of pixel colors (null = empty): zombies on the left lurch toward a
// survivor whose lead shrinks as the context fills. Caught at 100%.
export function scene({ count, frame, ratio, columns }) {
  const grid = Array.from({ length: HEIGHT }, () => Array(columns).fill(null))
  const caught = ratio >= 1
  const target = caught ? SPRITES.skull[0] : SPRITES.survivor[frame % 2]
  const targetW = target[0].length
  const lurch = frame % 4 >= 2 ? 1 : 0
  let n = count
  while (n > 1 && lurch + n * STRIDE + targetW > columns) n -= 1
  for (let i = 0; i < n; i++) stamp(grid, SPRITES.zombie[(i + frame) % 2], lurch + i * STRIDE)
  const hordeEnd = lurch + Math.max(0, n * STRIDE - (STRIDE - ZOMBIE_W))
  const room = Math.max(0, columns - hordeEnd - targetW)
  const gap = caught ? 0 : Math.max(1, Math.round(room * (1 - ratio)))
  stamp(grid, target, Math.min(columns - targetW, hordeEnd + gap))
  return grid
}

// Two pixel rows share one cell: ▀ painted with the top color on the
// bottom color.
export function toCells(pixels) {
  const rows = []
  for (let y = 0; y < pixels.length; y += 2) {
    const top = pixels[y]
    const bottom = pixels[y + 1] ?? []
    rows.push(
      top.map((t, x) => {
        const b = bottom[x] ?? null
        if (t !== null) return ['▀', t, b ?? DEFAULT_COLOR]
        if (b !== null) return ['▄', b, DEFAULT_COLOR]
        return [' ', DEFAULT_COLOR, DEFAULT_COLOR]
      }),
    )
  }
  return rows
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

function base64(bytes) {
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0)
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63]
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63] : '='
    out += i + 2 < bytes.length ? B64[n & 63] : '='
  }
  return out
}

// The packed string a Raster takes: three uint32 per cell, little-endian.
export function packCells(cells) {
  const numbers = cells.flat().flatMap(([ch, fg, bg]) => [ch.codePointAt(0), fg, bg])
  return base64(new Uint8Array(Uint32Array.from(numbers).buffer))
}
