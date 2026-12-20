// How each mochi wanders: a few slow hops one way, a pause, then back
// the other way; now and then a long run in one direction. Seeded, so
// tests can pin it down. Pure apart from a cache of walkers.

// Frames per step. Each step is one dot (half a terminal column).
const STEP_EVERY = 3

const LONG_RUN_CHANCE = 0.18 // a leg of 8..16 steps instead of 3..4
const STUMBLE_CHANCE = 0.1 // a step that makes no progress
const SHORT_PAUSE_CHANCE = 0.3 // a pause of one step instead of 2..6
const TURN_CHANCE = 0.85 // after a pause, walk back the other way

const CACHE_LIMIT = 512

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

const randomInt = (s, from, count) => from + Math.floor(nextRandom(s) * count)

// Steps to walk before pausing.
function legLength(s) {
  return nextRandom(s) < LONG_RUN_CHANCE ? randomInt(s, 8, 9) : randomInt(s, 3, 2)
}

// Frames to stand still after a leg.
function pauseLength(s) {
  return (nextRandom(s) < SHORT_PAUSE_CHANCE ? 1 : randomInt(s, 2, 5)) * STEP_EVERY
}

function start({ seed, index, width, size }) {
  const room = Math.max(0, width - size)
  const s = { room, frame: 0, rng: Math.floor(random(seed, index * 64 + 63) * 4294967296) | 0 }
  // Spread the crowd out (golden-ratio spacing, a little jitter).
  s.x = Math.round(((((index * 0.618034 + nextRandom(s) * 0.25) % 1) + 1) % 1) * room)
  s.dir = nextRandom(s) < 0.5 ? -1 : 1
  s.left = legLength(s)
  s.pause = 0
  s.phase = randomInt(s, 0, STEP_EVERY)
  s.moved = false
  return s
}

function rest(s) {
  s.pause -= 1
  if (s.pause > 0) return
  if (nextRandom(s) < TURN_CHANCE) s.dir = -s.dir
  s.left = legLength(s)
}

function step(s) {
  // A hop every STEP_EVERY frames: they are slow.
  s.phase = (s.phase + 1) % STEP_EVERY
  if (s.phase !== 0) return
  if (nextRandom(s) < STUMBLE_CHANCE) return
  const x = s.x + s.dir
  if (x < 0 || x > s.room) {
    // Bumped into the edge: turn back.
    s.dir = -s.dir
    s.left = legLength(s)
    return
  }
  s.x = x
  s.moved = true
  s.left -= 1
  // It keeps facing the way it walked until the pause is over.
  if (s.left === 0) s.pause = pauseLength(s)
}

function advance(s) {
  s.frame += 1
  s.moved = false
  if (s.pause > 0) rest(s)
  else step(s)
}

// The animation only moves forward, so keep each one's latest state and
// walk on from there. Asking for an earlier frame starts again from 0.
const walkers = new Map()

// Where the index-th mochi is on a frame: x (0..width-size), dir (1 =
// facing right, -1 = left) and whether it hopped on this frame.
export function creatureAt({ seed, index, frame, width, size }) {
  const key = `${seed}:${index}:${width}:${size}`
  let s = walkers.get(key)
  if (s === undefined || s.frame > frame) {
    if (walkers.size > CACHE_LIMIT) walkers.clear()
    s = start({ seed, index, width, size })
    walkers.set(key, s)
  }
  while (s.frame < frame) advance(s)
  return { x: s.x, dir: s.dir, moved: s.moved }
}

export const creatureX = (where) => creatureAt(where).x
