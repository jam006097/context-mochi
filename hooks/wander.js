// How each zombie shambles: a few slow steps one way, a pause, then back
// the other way; now and then a long trudge in one direction. Seeded, so
// tests can pin it down.

// A number in 0..1 from a seed and a key (a small integer hash).
export function random(seed, key) {
  let h = (Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(key | 0, 0x85ebca6b)) >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// mulberry32: a small sequential generator, its whole state is one integer.
function nextRandom(state) {
  state.rng = (state.rng + 0x6d2b79f5) | 0
  let t = state.rng
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// Frames per step. Each step is one dot (half a terminal column).
const STEP_EVERY = 3

const legLength = (s) => (nextRandom(s) < 0.18 ? 8 + Math.floor(nextRandom(s) * 9) : 3 + Math.floor(nextRandom(s) * 2))

function start({ seed, index, width, size }) {
  const room = Math.max(0, width - size)
  const s = { room, frame: 0, rng: Math.floor(random(seed, index * 64 + 63) * 4294967296) | 0 }
  // Spread the crowd out (golden-ratio spacing, a little jitter).
  s.x = Math.round(((((index * 0.618034 + nextRandom(s) * 0.25) % 1) + 1) % 1) * room)
  s.dir = nextRandom(s) < 0.5 ? -1 : 1
  s.left = legLength(s)
  s.pause = 0
  s.phase = Math.floor(nextRandom(s) * STEP_EVERY)
  s.moved = false
  return s
}

function advance(s) {
  s.frame += 1
  s.moved = false
  if (s.pause > 0) {
    s.pause -= 1
    if (s.pause === 0) {
      if (nextRandom(s) < 0.85) s.dir = -s.dir
      s.left = legLength(s)
    }
    return
  }
  // A step every third frame: zombies are slow.
  s.phase = (s.phase + 1) % STEP_EVERY
  if (s.phase !== 0) return
  if (nextRandom(s) < 0.1) return // stumbles, no progress
  const x = s.x + s.dir
  if (x < 0 || x > s.room) {
    s.dir = -s.dir
    s.left = legLength(s)
    return
  }
  s.x = x
  s.moved = true
  s.left -= 1
  if (s.left === 0) {
    // Turn around after a short or a longer pause (it keeps facing the
    // way it walked until it turns). Pauses are counted in steps.
    s.pause = (nextRandom(s) < 0.3 ? 1 : 2 + Math.floor(nextRandom(s) * 5)) * STEP_EVERY
  }
}

// The animation only moves forward, so keep each zombie's latest state and
// walk on from there. Asking for an earlier frame starts again from 0.
const walkers = new Map()

export function zombieAt({ seed, index, frame, width, size }) {
  const key = `${seed}:${index}:${width}:${size}`
  let s = walkers.get(key)
  if (s === undefined || s.frame > frame) {
    if (walkers.size > 512) walkers.clear()
    s = start({ seed, index, width, size })
    walkers.set(key, s)
  }
  while (s.frame < frame) advance(s)
  return { x: s.x, dir: s.dir, moved: s.moved }
}

export const zombieX = (where) => zombieAt(where).x

// 1 = facing right, -1 = facing left.
export const facing = (where) => zombieAt(where).dir
