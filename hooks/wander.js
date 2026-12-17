// How each zombie shambles: a slow, irregular back-and-forth with stops,
// lurches and twitches. Pure and seeded, so tests can pin it down.

// A number in 0..1 from a seed and a key (a small integer hash).
export function random(seed, key) {
  let h = (Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(key | 0, 0x85ebca6b)) >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

const k = (index, slot) => index * 64 + slot

// Where zombie `index` stands at `frame`, in a strip `width` wide, for a
// sprite `size` wide.
export function zombieX({ seed, index, frame, width, size }) {
  const r = (slot) => random(seed, k(index, slot))
  const room = Math.max(0, width - size)
  // Spread the crowd out (golden-ratio spacing, a little jitter) so a
  // newcomer usually finds a patch of its own to shamble in.
  const center = (((index * 0.618034 + r(0) * 0.25) % 1) + 1) % 1 * room
  const amp = 2 + r(1) * Math.max(2, room * 0.12)
  const f1 = 0.03 + r(2) * 0.06
  const f2 = 0.11 + r(3) * 0.17
  const p1 = r(4) * Math.PI * 2
  const p2 = r(5) * Math.PI * 2

  // Stop for a few frames, then lurch to catch up.
  const block = Math.floor(frame / 4)
  const hold = 1 + Math.floor(random(seed, k(index, 8) + block * 4096) * 4)
  const t = frame - (frame % hold)

  let x = center + amp * (0.65 * Math.sin(f1 * t + p1) + 0.35 * Math.sin(f2 * t + p2))
  // An occasional twitch.
  const twitch = random(seed, k(index, 9) + frame * 4096)
  if (twitch < 0.06) x -= 1
  else if (twitch > 0.94) x += 1
  return Math.min(room, Math.max(0, Math.round(x)))
}

// 1 = facing right, -1 = facing left: the way it last moved.
export function facing({ seed, index, frame, width, size }) {
  const at = (f) => zombieX({ seed, index, frame: f, width, size })
  let now = at(frame)
  for (let f = frame - 1; f >= Math.max(0, frame - 60); f--) {
    const before = at(f)
    if (before !== now) return now > before ? 1 : -1
    now = before
  }
  return 1
}
