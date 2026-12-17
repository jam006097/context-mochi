// Pure logic for context-zombies. No Claude Code APIs here, so it can be
// unit-tested with plain `node --test`.

const ZOMBIE = '🧟'
const RUNNER = '🏃'
const SKULL = '💀'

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

// The horde shambles: the spacing between zombies shifts every frame.
function horde(count, frame) {
  let out = frame % 2 ? ' ' : ''
  for (let i = 0; i < count; i++) {
    if (i > 0 && (i + frame) % 3 === 0) out += ' '
    out += ZOMBIE
  }
  return out
}

// One line: zombies on the left chasing a survivor whose lead shrinks as
// the context fills. At 100% the survivor is caught.
export function hordeLine({ count, frame, ratio, width }) {
  const caught = ratio >= 1
  const target = caught ? SKULL : RUNNER
  let n = count
  let pack = horde(n, frame)
  while (n > 0 && columns(pack) + columns(target) > width) pack = horde(--n, frame)
  const room = Math.max(0, width - columns(pack) - columns(target))
  const gap = caught ? 0 : Math.round(room * (1 - ratio))
  return pack + ' '.repeat(gap) + target
}

export function formatTokens(n) {
  if (n < 1000) return String(n)
  if (n < 1_000_000) return `${Math.round(n / 1000)}k`
  return `${Number((n / 1_000_000).toFixed(1))}M`
}
