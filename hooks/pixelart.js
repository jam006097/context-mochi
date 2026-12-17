// Pixel-art horde for the terminal's Raster element. Pure functions only.
import { zombieX, facing } from './wander.js'

// The value that means "use the terminal's default color".
export const DEFAULT_COLOR = 0x01000000

export const PALETTE = {
  g: 0x7bc043, // zombie skin
  r: 0xff3030, // zombie eye
  b: 0x4a6fa5, // torn shirt
  p: 0x6b4a2b, // trousers
}

// 8 pixels tall = 4 terminal rows with half blocks. Drawn facing right.
// A standing slump with arms out, then two clumsy, dragging steps.
export const SPRITES = {
  zombie: [
    ['.gggg.', '.ggrg.', '.gggg.', 'bbbggg', '.bbb..', '.ppp..', '.p.p..', '.p.p..'],
    ['..gggg', '..ggrg', '.gggg.', 'bbbggg', '.bbb..', '.ppp..', 'pp..p.', 'p...p.'],
    ['.gggg.', '.ggrg.', '..gggg', '.bbbgg', 'bbbb..', '.ppp..', '..pp..', '.pp...'],
  ],
}

const HEIGHT = 8
const SIZE = 6
const MAX_COLUMNS = 72
const MIN_COLUMNS = 12

export function sceneColumns(available) {
  return Math.max(MIN_COLUMNS, Math.min(MAX_COLUMNS, available))
}

export function mirror(sprite) {
  return sprite.map((row) => [...row].reverse().join(''))
}

function stamp(grid, sprite, x) {
  sprite.forEach((row, y) => {
    ;[...row].forEach((ch, dx) => {
      const col = x + dx
      if (ch !== '.' && col >= 0 && col < grid[y].length) grid[y][col] = PALETTE[ch]
    })
  })
}

// A grid of pixel colors (null = empty) with `count` zombies shambling
// about. Newer zombies are drawn behind older ones, so a newcomer never
// changes how the others look.
export function scene({ count, frame, seed, columns }) {
  const grid = Array.from({ length: HEIGHT }, () => Array(columns).fill(null))
  for (let index = count - 1; index >= 0; index--) {
    const where = { seed, index, width: columns, size: SIZE }
    const x = zombieX({ ...where, frame })
    const moving = frame > 0 && x !== zombieX({ ...where, frame: frame - 1 })
    const pose = SPRITES.zombie[moving ? 1 + ((frame + index) % 2) : 0]
    stamp(grid, facing({ ...where, frame }) < 0 ? mirror(pose) : pose, x)
  }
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
