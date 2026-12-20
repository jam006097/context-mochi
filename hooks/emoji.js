// Text fallback for apps without pixel art: mochi hopping along a line of
// emoji. Pure functions only.
import { creatureX } from './wander.js'

const MOCHI = '🍡'
const MOCHI_COLUMNS = 2
const MIN_WIDTH = 8
const MAX_WIDTH = 60

export function lineWidth(available) {
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, available))
}

// Leftmost start of two free cells, searching outward from `want`.
// -1 when the line is full.
function nearestFree(taken, want) {
  for (let d = 0; d < taken.length; d++) {
    for (const x of [want + d, want - d]) {
      if (x >= 0 && x + 1 < taken.length && !taken[x] && !taken[x + 1]) return x
    }
  }
  return -1
}

// Where each one stands. Bumped into another one: it stands at the
// nearest free spot instead; with no room left it is not shown.
function placeAll({ count, frame, seed, width }) {
  const taken = Array(width).fill(false)
  const starts = new Set()
  for (let index = 0; index < count; index++) {
    const want = creatureX({ seed, index, frame, width, size: MOCHI_COLUMNS })
    const x = nearestFree(taken, want)
    if (x === -1) continue
    taken[x] = taken[x + 1] = true
    starts.add(x)
  }
  return starts
}

export function emojiLine({ count, frame, seed, width }) {
  const starts = placeAll({ count, frame, seed, width })
  let out = ''
  for (let x = 0; x < width; x++) {
    if (starts.has(x)) {
      out += MOCHI
      x += MOCHI_COLUMNS - 1
    } else out += ' '
  }
  return out.trimEnd()
}
