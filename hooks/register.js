// context-zombies: the fuller the context, the more zombies shamble about
// above the prompt.
import { contextTokens, band } from './context.js'
import { emojiLine, lineWidth, columns } from './emoji.js'
import { scene, sceneColumns, toCells, packCells, DOTS_ACROSS } from './pixelart.js'

const FRAME_MS = 200

let tokens = 0
let frame = 0
// Picks this session's dance. Fixed until session.start, so tests can pin it.
let seed = 1

export function register(on, options = {}) {
  const fullAt = Number(options.full_at_tokens) || 400_000
  const maxZombies = Number(options.max_zombies) || 12

  // Animate five times a second while there is a horde (each zombie only
  // takes a step every third frame).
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
    const shown = band({ tokens, fullAt, maxZombies })
    if (shown === null) return next(e)
    const { Box, Text, Raster } = $.ui.resolve(e)
    const { count, color, bold, label } = shown
    const space = (e.viewport?.columns ?? 80) - columns(label) - 4

    // The terminal gets pixel art; other apps have no Raster, so emoji.
    let horde
    if (e.surface === 'terminal') {
      const cells = toCells(scene({ count, frame, seed, columns: sceneColumns(space) * DOTS_ACROSS }))
      horde = Raster({ key: 'horde', columns: cells[0].length, rows: cells.length, cells: packCells(cells) })
    } else {
      const line = emojiLine({ count, frame, seed, width: lineWidth(space) })
      horde = Text({ color, wrap: 'truncate', children: [line] })
    }
    return Box({ flexDirection: 'row', columnGap: 1, children: [horde, Text({ color, bold, children: [label] })] })
  })
}
