// context-zombies: the fuller the context, the more zombies shamble about
// above the prompt.
import { contextTokens, usageRatio, zombieCount, mood, emojiLine, formatTokens, columns } from './zombies.js'
import { scene, sceneColumns, toCells, packCells } from './pixelart.js'

const COLORS = { calm: 'green', crowded: 'yellow', danger: 'red' }
const FRAME_MS = 200
const MAX_LINE = 60

let tokens = 0
let frame = 0
// Picks this session's dance. Fixed until session.start, so tests can pin it.
let seed = 1

export function register(on, options = {}) {
  const fullAt = Number(options.full_at_tokens) || 400_000
  const maxZombies = Number(options.max_zombies) || 12

  // Animate: a shambling step five times a second while there is a horde.
  on('session.start', async ($, e, next) => {
    seed = ((await $.clock.now()) % 2147483647) | 0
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
    const { Box, Text, Raster } = $.ui.resolve(e)
    const ratio = usageRatio(tokens, fullAt)
    const count = zombieCount(ratio, maxZombies)
    const color = COLORS[mood(ratio)]
    const label = `${Math.round(ratio * 100)}% ${formatTokens(tokens)}/${formatTokens(fullAt)}`
    const available = (e.viewport?.columns ?? 80) - columns(label) - 4
    const info = Text({ color, bold: ratio >= 0.8, children: [label] })

    // The terminal gets pixel art; other apps have no Raster, so emoji.
    if (e.surface === 'terminal') {
      const cells = toCells(scene({ count, frame, seed, columns: sceneColumns(available) }))
      return Box({
        flexDirection: 'row',
        columnGap: 1,
        children: [Raster({ key: 'horde', columns: cells[0].length, rows: cells.length, cells: packCells(cells) }), info],
      })
    }
    const line = emojiLine({ count, frame, seed, width: Math.max(8, Math.min(MAX_LINE, available)) })
    return Box({
      flexDirection: 'row',
      columnGap: 1,
      children: [Text({ color, wrap: 'truncate', children: [line] }), info],
    })
  })
}
