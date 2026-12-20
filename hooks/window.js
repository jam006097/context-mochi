// How big the context window is. Models differ (200k, 1M, ...), so a fixed
// limit shows the wrong percentage. Pure functions only.

// Used when nothing tells us the size: current models have a 1M window.
export const FALLBACK_WINDOW = 1_000_000

const ONE_MILLION = 1_000_000
const MIN_WINDOW = 10_000
const MAX_DEPTH = 3
const SIZE_KEYS = /^(size|max|limit|total)$/i

const isSize = (n) => typeof n === 'number' && Number.isFinite(n) && n >= MIN_WINDOW
const isWindowKey = (key) => /window/i.test(key)
// An auto-compact threshold is not the window itself.
const isCompactKey = (key) => /compact/i.test(key)

// "opus[1m]", "claude-opus-5-5[1m]": the 1M-context variant.
export function windowFromModel(model) {
  return typeof model === 'string' && /\[1m\]/i.test(model) ? ONE_MILLION : null
}

// Whatever Claude Code reports about the session, searched for a number
// named like a context window ({ contextWindowSize }, { contextWindow: {
// size } }, ...). null when there is none.
export function windowFromUsage(info, depth = 0, inWindow = false) {
  if (info === null || typeof info !== 'object' || depth > MAX_DEPTH) return null
  const entries = Object.entries(info).filter(([key]) => !isCompactKey(key))
  // A size right here wins over one further down.
  for (const [key, value] of entries) {
    const named = isWindowKey(key) || (inWindow && SIZE_KEYS.test(key))
    if (named && isSize(value)) return value
  }
  for (const [key, value] of entries) {
    const found = windowFromUsage(value, depth + 1, inWindow || isWindowKey(key))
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
