// context-zombies: the fuller the context, the bigger the zombie horde
// shambling above the prompt.
import { contextTokens, usageRatio, zombieCount, mood, hordeLine, formatTokens, columns } from './zombies.js'

const COLORS = { calm: 'green', crowded: 'yellow', danger: 'red' }
const FRAME_MS = 500
const MAX_LINE = 60

let tokens = 0
let frame = 0

export function register(on, options = {}) {
  const fullAt = Number(options.full_at_tokens) || 400_000
  const maxZombies = Number(options.max_zombies) || 12

  // Animate: shuffle the horde twice a second while there is one.
  on('session.start', async ($, e, next) => {
    $.clock.every(FRAME_MS, () => {
      if (tokens === 0) return
      frame += 1
      $.ui.invalidate('ui.render')
    })
    return next(e)
  })

  // Each main-conversation request tells us how big the context is now.
  on('turn.step', async function* ($, e, next) {
    const result = yield* next(e)
    if (e.agentId === undefined) {
      const t = contextTokens(result?.usage)
      if (t !== null) {
        tokens = t
        $.ui.invalidate('ui.render')
      }
    }
    return result
  })

  // /clear and compaction wipe out the horde.
  on('classic.SessionStart', async ($, e, next) => {
    if (e.source === 'clear' || e.source === 'compact') {
      tokens = 0
      $.ui.invalidate('ui.render')
    }
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (tokens === 0) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    const ratio = usageRatio(tokens, fullAt)
    const label = `${Math.round(ratio * 100)}% ${formatTokens(tokens)}/${formatTokens(fullAt)}`
    const available = (e.viewport?.columns ?? 80) - columns(label) - 4
    const width = Math.max(8, Math.min(MAX_LINE, available))
    const line = hordeLine({ count: zombieCount(ratio, maxZombies), frame, ratio, width })
    return Box({
      flexDirection: 'row',
      columnGap: 1,
      children: [
        Text({ color: COLORS[mood(ratio)], wrap: 'truncate', children: [line] }),
        Text({ dimColor: true, children: [label] }),
      ],
    })
  })
}
