// context-mochi: the fuller the context, the more mochi hop about
// above the prompt. This file is the glue to Claude Code; everything it
// decides is in the pure modules next to it.
import { contextTokens, band, clearsContext } from './context.js'
import { contextWindow, windowFromUsage } from './window.js'
import { hordeSpace } from './layout.js'
import { emojiLine, lineWidth } from './emoji.js'
import { drawHorde, sceneColumns } from './pixelart.js'
import { toRaster } from './braille.js'

const FRAME_MS = 200
const DEFAULT_MAX_MOCHI = 12

// Ask Claude Code how big the window is, without holding up the turn.
// Where it can't say, the model's name decides.
function askWindowSize($, state) {
  try {
    Promise.resolve($.session.usage())
      .then((info) => {
        const size = windowFromUsage(info)
        if (size !== null && size !== state.reported) {
          state.reported = size
          $.ui.invalidate('ui.render')
        }
      })
      .catch(() => {})
  } catch {}
}

export function register(on, options = {}) {
  const maxMochi = Number(options.max_mochi) || DEFAULT_MAX_MOCHI
  const state = {
    tokens: 0,
    frame: 0,
    // What sets 100%: the model in use and the window Claude Code reports.
    model: undefined,
    reported: null,
    // Picks this session's dance. Fixed until session.start, so tests can pin it.
    seed: 1,
  }

  // Animate five times a second while there are mochi (each one only
  // hops every third frame).
  on('session.start', async ($, e, next) => {
    state.seed = ((await $.clock.now()) % 2147483647) | 0
    $.clock.every(FRAME_MS, () => {
      if (state.tokens === 0) return
      state.frame += 1
      $.ui.invalidate('ui.render')
    })
    return next(e)
  })

  // Each main-conversation request tells us how big the context is now.
  // Subagents have contexts of their own, so they don't count.
  on('turn.step', async function* ($, e, next) {
    const result = yield* next(e)
    if (e.agentId !== undefined) return result
    const tokens = contextTokens(result?.usage)
    if (tokens === null) return result
    state.tokens = tokens
    state.model = e.model ?? state.model
    askWindowSize($, state)
    $.ui.invalidate('ui.render')
    return result
  })

  // /clear and compaction wipe out the mochi.
  on('classic.SessionStart', async ($, e, next) => {
    if (clearsContext(e.source)) {
      state.tokens = 0
      $.ui.invalidate('ui.render')
    }
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const { tokens, frame, seed, model, reported } = state
    const fullAt = contextWindow({ configured: options.full_at_tokens, reported, model })
    const shown = band({ tokens, fullAt, maxMochi })
    if (shown === null) return next(e)
    const { Box, Text, Raster } = $.ui.resolve(e)
    const { count, color, bold, label } = shown
    const space = hordeSpace({ viewportColumns: e.viewport?.columns, label })

    // The terminal gets pixel art; other apps have no Raster, so emoji.
    const horde =
      e.surface === 'terminal'
        ? Raster({ key: 'horde', ...toRaster(drawHorde({ count, frame, seed, columns: sceneColumns(space) })) })
        : Text({ color, wrap: 'truncate', children: [emojiLine({ count, frame, seed, width: lineWidth(space) })] })
    return Box({ flexDirection: 'row', columnGap: 1, children: [horde, Text({ color, bold, children: [label] })] })
  })
}
