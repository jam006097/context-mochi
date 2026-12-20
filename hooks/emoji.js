// Text fallback for apps without pixel art: mochi hopping along a line of
// emoji. Pure functions only.
import { creatureX } from './wander.js'

const MOCHI = '🍡'
const MIN_WIDTH = 8
const MAX_WIDTH = 60

// Terminal columns: emoji outside the BMP take 2 cells.
export function columns(text) {
  let n = 0
  for (const ch of text) n += ch.codePointAt(0) > 0xffff ? 2 : 1
  return n
}

export function lineWidth(available) {
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, available))
}

// Leftmost start of two free cells, searching outward from `want`.
function nearestFree(taken, want) {
  for (let d = 0; d < taken.length; d++) {
    for (const x of [want + d, want - d]) {
      if (x >= 0 && x + 1 < taken.length && !taken[x] && !taken[x + 1]) return x
    }
  }
  return -1
}

export function emojiLine({ count, frame, seed, width }) {
  const taken = Array(width).fill(false)
  const starts = new Set()
  for (let index = 0; index < count; index++) {
    const want = creatureX({ seed, index, frame, width, size: 2 })
    // Bumped into another one: stand at the nearest free spot instead.
    const x = nearestFree(taken, want)
    if (x === -1) continue
    taken[x] = taken[x + 1] = true
    starts.add(x)
  }
  let out = ''
  for (let x = 0; x < width; x++) {
    if (starts.has(x)) {
      out += MOCHI
      x += 1
    } else out += ' '
  }
  return out.trimEnd()
}
