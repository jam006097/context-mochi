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
    label: `${Math.round(ratio * 100)}% ${formatTokens(tokens)}/${formatTokens(fullAt)}`,
  }
}
