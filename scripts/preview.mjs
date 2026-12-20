// Watch the horde in any truecolor terminal, no Claude Code needed:
//   node scripts/preview.mjs            (fills up from 0% to 100%)
//   node scripts/preview.mjs 0.6        (stays at 60%)
import { scene, toCells, DEFAULT_COLOR, DOTS_ACROSS } from '../hooks/pixelart.js'
import { creatureCount } from '../hooks/context.js'

const fixed = process.argv[2] === undefined ? null : Number(process.argv[2])
const fg = (c) => (c === DEFAULT_COLOR ? '\x1b[39m' : `\x1b[38;2;${c >> 16};${(c >> 8) & 255};${c & 255}m`)
const bg = (c) => (c === DEFAULT_COLOR ? '\x1b[49m' : `\x1b[48;2;${c >> 16};${(c >> 8) & 255};${c & 255}m`)

let frame = 0
const seed = Date.now() % 2147483647
process.stdout.write('\x1b[?25l')
process.on('SIGINT', () => { process.stdout.write('\x1b[?25h\n'); process.exit(0) })
setInterval(() => {
  const ratio = fixed ?? Math.min(1, (frame % 150) / 120)
  const cells = toCells(scene({ count: creatureCount(ratio, 12), frame, seed, columns: 72 * DOTS_ACROSS }))
  const lines = cells.map((row) => row.map(([ch, f, b]) => fg(f) + bg(b) + ch).join('') + '\x1b[0m')
  process.stdout.write(`${frame ? '\x1b[3A' : ''}${lines.join('\n')}\n${Math.round(ratio * 100)}%   \n`)
  frame += 1
}, 200)
