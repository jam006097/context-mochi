// How full the context is, and what the band above the prompt says about
// it. Pure functions only, so plain `node --test` can check them.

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

export function formatTokens(n) {
  if (n < 1000) return String(n)
  if (n < 1_000_000) return `${Math.round(n / 1000)}k`
  return `${Number((n / 1_000_000).toFixed(1))}M`
}

function colorFor(ratio) {
  if (ratio >= 0.8) return 'red'
  if (ratio >= 0.5) return 'yellow'
  return 'green'
}

// Everything the band shows except the zombies' drawing. null = no band.
export function band({ tokens, fullAt, maxZombies }) {
  if (tokens <= 0) return null
  const ratio = usageRatio(tokens, fullAt)
  return {
    ratio,
    count: zombieCount(ratio, maxZombies),
    color: colorFor(ratio),
    bold: ratio >= 0.8,
    // Rounded down, as Claude Code's status line shows it.
    label: `${Math.floor(ratio * 100)}% ${formatTokens(tokens)}/${formatTokens(fullAt)}`,
  }
}

// How big the context window is. Models differ (200k, 1M, ...), so a fixed
// limit shows the wrong percentage.

// Used when nothing tells us the size: current models have a 1M window.
export const FALLBACK_WINDOW = 1_000_000

const MIN_WINDOW = 10_000
const SIZE_KEYS = /^(size|max|limit|total)$/i

// "opus[1m]", "claude-opus-5-5[1m]": the 1M-context variant.
export function windowFromModel(model) {
  return typeof model === 'string' && /\[1m\]/i.test(model) ? 1_000_000 : null
}

const isSize = (n) => typeof n === 'number' && Number.isFinite(n) && n >= MIN_WINDOW

// Whatever Claude Code reports about the session, searched for a number
// named like a context window ({ contextWindowSize }, { contextWindow: {
// size } }, ...). null when there is none.
export function windowFromUsage(info, depth = 0, inWindow = false) {
  if (info === null || typeof info !== 'object' || depth > 3) return null
  // An auto-compact threshold is not the window itself.
  const entries = Object.entries(info).filter(([key]) => !/compact/i.test(key))
  for (const [key, value] of entries) {
    const windowKey = /window/i.test(key)
    if ((windowKey || (inWindow && SIZE_KEYS.test(key))) && isSize(value)) return value
  }
  for (const [key, value] of entries) {
    const found = windowFromUsage(value, depth + 1, inWindow || /window/i.test(key))
    if (found !== null) return found
  }
  return null
}

// The setting wins; then what Claude Code reports; then the model's name.
export function contextWindow({ configured, reported, model } = {}) {
  if (Number(configured) > 0) return Number(configured)
  if (isSize(reported)) return reported
  return windowFromModel(model) ?? FALLBACK_WINDOW
}
