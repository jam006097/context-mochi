// Dot art for the terminal's Raster element. Pure functions only.
import { creatureAt, random } from './wander.js'

// The value that means "use the terminal's default color".
export const DEFAULT_COLOR = 0x01000000

// The eye. It is never drawn: braille gives one color per cell, so an
// eye is a dent (an unlit dot) in the body.
export const PALETTE = {
  e: 0x202020,
}

// Mochi: soft, squishy rice-cake blobs. Most are pink; now and then a rare
// silver or gold one turns up and glints.
export const KINDS = {
  plain: { body: 0xf2a0bf, shine: 0xf2a0bf, chance: 0 },
  silver: { body: 0xb8c0c8, shine: 0xffffff, chance: 0.08 },
  gold: { body: 0xe6b422, shine: 0xfff3b0, chance: 0.03 },
}

// 8 dots tall = 2 terminal rows with braille; k = body, e = eye. A flat,
// round-cornered lump (no point on top), eyes toward where it is going.
// Resting, then a hop (off the ground) and a squashed landing.
export const SPRITES = {
  mochi: [
    ['......', '......', '.kkkk.', 'kkkkkk', 'kkekek', 'kkkkkk', 'kkkkkk', '.kkkk.'],
    ['.kkkk.', 'kkkkkk', 'kkekek', 'kkkkkk', 'kkkkkk', '.kkkk.', '......', '......'],
    ['......', '......', '......', '.kkkk.', 'kkekek', 'kkkkkk', 'kkkkkk', 'kkkkkk'],
  ],
}

// Which kind the index-th mochi is, fixed for the session. The first one
// is always plain.
export function kindOf({ seed, index }) {
  if (index === 0) return 'plain'
  const roll = random(seed, index * 64 + 7)
  if (roll < KINDS.gold.chance) return 'gold'
  if (roll < KINDS.gold.chance + KINDS.silver.chance) return 'silver'
  return 'plain'
}

// Rare ones glint for 2 frames out of every 16, each on its own beat.
export function bodyColor({ kind, frame, index }) {
  const { body, shine } = KINDS[kind]
  return (frame + index * 5) % 16 < 2 ? shine : body
}

// One terminal cell holds 2 dots across and 4 down (a braille character).
export const DOTS_ACROSS = 2
const DOTS_DOWN = 4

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

function stamp(grid, sprite, x, colors) {
  sprite.forEach((row, y) => {
    ;[...row].forEach((ch, dx) => {
      const col = x + dx
      if (ch !== '.' && col >= 0 && col < grid[y].length) grid[y][col] = colors[ch]
    })
  })
}

// A grid of pixel colors (null = empty) with `count` mochi hopping about.
// Newer ones are drawn behind older ones, so a newcomer never changes how
// the others look.
export function scene({ count, frame, seed, columns }) {
  const grid = Array.from({ length: HEIGHT }, () => Array(columns).fill(null))
  for (let index = count - 1; index >= 0; index--) {
    const { x, dir, moved } = creatureAt({ seed, index, frame, width: columns, size: SIZE })
    // On the frame it moves: in the air, then squashed on landing.
    const pose = SPRITES.mochi[moved ? 1 + (x % 2) : 0]
    const colors = { k: bodyColor({ kind: kindOf({ seed, index }), frame, index }), e: PALETTE.e }
    stamp(grid, dir < 0 ? mirror(pose) : pose, x, colors)
  }
  return grid
}

// Braille dot bits, indexed [y][x] inside one cell.
const DOT_BITS = [
  [0x01, 0x08],
  [0x02, 0x10],
  [0x04, 0x20],
  [0x40, 0x80],
]

// A braille cell has only one color, so the eye is left unlit: a dent in
// the body reads as an eye.
const HOLES = new Set([PALETTE.e])

// Each 2×4 block of pixels becomes one braille character, painted in the
// color most of its dots have (the first one seen wins a tie).
export function toCells(pixels) {
  const width = Math.max(0, ...pixels.map((row) => row.length))
  const rows = []
  for (let y0 = 0; y0 < pixels.length; y0 += DOTS_DOWN) {
    const row = []
    for (let x0 = 0; x0 < width; x0 += DOTS_ACROSS) {
      let bits = 0
      const counts = new Map()
      for (let dy = 0; dy < DOTS_DOWN; dy++) {
        for (let dx = 0; dx < DOTS_ACROSS; dx++) {
          const c = pixels[y0 + dy]?.[x0 + dx] ?? null
          if (c === null || HOLES.has(c)) continue
          bits |= DOT_BITS[dy][dx]
          counts.set(c, (counts.get(c) ?? 0) + 1)
        }
      }
      if (bits === 0) {
        row.push([' ', DEFAULT_COLOR, DEFAULT_COLOR])
        continue
      }
      let color = null
      let most = 0
      for (const [c, n] of counts) if (n > most) [color, most] = [c, n]
      row.push([String.fromCodePoint(0x2800 + bits), color, DEFAULT_COLOR])
    }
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
