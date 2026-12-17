import { zombieX } from './wander.js'

// Pure logic for context-zombies. No Claude Code APIs here, so it can be
// unit-tested with plain `node --test`.

const ZOMBIE = '🧟'

// Tokens the model had to read this step = the current context size.
export function contextTokens(usage) {
  if (!usage) return null
  return (
    (usage.input_tokens ?? 0) +
    (usage.cache_read_input_tokens ?? 0) +
    (usage.cache_creation_input_tokens ?? 0)
  )
}

export function usageRatio(tokens, fullAt) {
  return Math.min(1, Math.max(0, tokens / fullAt))
}

export function zombieCount(ratio, max) {
  if (ratio <= 0) return 0
  return Math.min(max, Math.ceil(ratio * max))
}

export function mood(ratio) {
  if (ratio >= 0.8) return 'danger'
  if (ratio >= 0.5) return 'crowded'
  return 'calm'
}

// Terminal columns: emoji outside the BMP take 2 cells.
export function columns(text) {
  let n = 0
  for (const ch of text) n += ch.codePointAt(0) > 0xffff ? 2 : 1
  return n
}

function nearestFree(taken, want) {
  for (let d = 0; d < taken.length; d++) {
    for (const x of [want + d, want - d]) {
      if (x >= 0 && x + 1 < taken.length && !taken[x] && !taken[x + 1]) return x
    }
  }
  return -1
}

// Text fallback for apps without pixel art: zombies wandering a line.
export function emojiLine({ count, frame, seed, width }) {
  const taken = Array(width).fill(false)
  const starts = new Set()
  for (let index = 0; index < count; index++) {
    const want = zombieX({ seed, index, frame, width, size: 2 })
    // Bumped into another zombie: stand at the nearest free spot instead.
    const x = nearestFree(taken, want)
    if (x === -1) continue
    taken[x] = taken[x + 1] = true
    starts.add(x)
  }
  let out = ''
  for (let x = 0; x < width; x++) {
    if (starts.has(x)) {
      out += ZOMBIE
      x += 1
    } else out += ' '
  }
  return out.trimEnd()
}

export function formatTokens(n) {
  if (n < 1000) return String(n)
  if (n < 1_000_000) return `${Math.round(n / 1000)}k`
  return `${Number((n / 1_000_000).toFixed(1))}M`
}
