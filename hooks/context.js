// How full the context is, and what the band above the prompt says about
// it. Pure functions only, so plain `node --test` can check them.

// From here the label turns yellow, then bold red.
const WARN_AT = 0.5
const ALERT_AT = 0.8

// Tokens the model had to read this step = the current context size.
export function contextTokens(usage) {
  if (!usage) return null
  return (
    (usage.input_tokens ?? 0) +
    (usage.cache_read_input_tokens ?? 0) +
    (usage.cache_creation_input_tokens ?? 0)
  )
}

// /clear and auto-compaction start the context over.
export function clearsContext(source) {
  return source === 'clear' || source === 'compact'
}

export function usageRatio(tokens, fullAt) {
  return Math.min(1, Math.max(0, tokens / fullAt))
}

export function creatureCount(ratio, max) {
  if (ratio <= 0) return 0
  return Math.min(max, Math.ceil(ratio * max))
}

export function formatTokens(n) {
  if (n < 1000) return String(n)
  const thousands = Math.round(n / 1000)
  // 999,999 rounds to 1000k: say 1M instead.
  if (thousands < 1000) return `${thousands}k`
  return `${Number((n / 1_000_000).toFixed(1))}M`
}

function colorFor(ratio) {
  if (ratio >= ALERT_AT) return 'red'
  if (ratio >= WARN_AT) return 'yellow'
  return 'green'
}

// Rounded down, as Claude Code's status line shows it.
function labelFor(ratio, tokens, fullAt) {
  return `${Math.floor(ratio * 100)}% ${formatTokens(tokens)}/${formatTokens(fullAt)}`
}

// Everything the band shows except the drawing. null = no band.
export function band({ tokens, fullAt, maxMochi }) {
  if (tokens <= 0) return null
  const ratio = usageRatio(tokens, fullAt)
  return {
    ratio,
    count: creatureCount(ratio, maxMochi),
    color: colorFor(ratio),
    bold: ratio >= ALERT_AT,
    label: labelFor(ratio, tokens, fullAt),
  }
}
