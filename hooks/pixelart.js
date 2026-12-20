// Dot art of the mochi for the terminal. Pure functions only.
import { creatureAt, random } from './wander.js'
import { toCells, DOTS_ACROSS } from './braille.js'

// The eye. It is never drawn: braille gives one color per cell, so an
// eye is a dent (an unlit dot) in the body.
export const PALETTE = {
  e: 0x202020,
}
const UNLIT = [PALETTE.e]

// Mochi: soft, squishy blobs. Most are light blue; now and then a rare
// silver or gold one turns up and glints.
export const KINDS = {
  plain: { body: 0x7fcff0, shine: 0x7fcff0, chance: 0 },
  silver: { body: 0xb8c0c8, shine: 0xffffff, chance: 0.08 },
  gold: { body: 0xe6b422, shine: 0xfff3b0, chance: 0.03 },
}

// 8 dots tall = 2 terminal rows with braille; k = body, e = eye. A flat,
// round-cornered lump (no point on top), eyes toward where it is going.
export const POSES = { rest: 0, hop: 1, land: 2 }
export const SPRITES = {
  mochi: [
    // rest
    ['......', '......', '.kkkk.', 'kkkkkk', 'kkekek', 'kkkkkk', 'kkkkkk', '.kkkk.'],
    // hop: off the ground
    ['.kkkk.', 'kkkkkk', 'kkekek', 'kkkkkk', 'kkkkkk', '.kkkk.', '......', '......'],
    // land: squashed
    ['......', '......', '......', '.kkkk.', 'kkekek', 'kkkkkk', 'kkkkkk', 'kkkkkk'],
  ],
}

const HEIGHT = SPRITES.mochi[0].length
const SIZE = SPRITES.mochi[0][0].length
const MAX_COLUMNS = 72
const MIN_COLUMNS = 12

// Rare ones glint for GLINT_FRAMES out of every GLINT_EVERY, each on its
// own beat.
const GLINT_EVERY = 16
const GLINT_FRAMES = 2
const GLINT_OFFSET = 5

// Which kind the index-th mochi is, fixed for the session. The first one
// is always plain.
export function kindOf({ seed, index }) {
  if (index === 0) return 'plain'
  const roll = random(seed, index * 64 + 7)
  if (roll < KINDS.gold.chance) return 'gold'
  if (roll < KINDS.gold.chance + KINDS.silver.chance) return 'silver'
  return 'plain'
}

export function bodyColor({ kind, frame, index }) {
  const { body, shine } = KINDS[kind]
  return (frame + index * GLINT_OFFSET) % GLINT_EVERY < GLINT_FRAMES ? shine : body
}

// On the frame it moves it is in the air or squashed on landing, by turns.
export function poseFor({ moved, x }) {
  if (!moved) return POSES.rest
  return x % 2 === 0 ? POSES.hop : POSES.land
}

// How many terminal columns the band uses.
export function sceneColumns(available) {
  return Math.max(MIN_COLUMNS, Math.min(MAX_COLUMNS, available))
}

export function mirror(sprite) {
  return sprite.map((row) => [...row].reverse().join(''))
}

function stamp(grid, sprite, x, colors) {
  sprite.forEach((row, y) => {
    ;[...row].forEach((ch, dx) => {
      const col = x + dx
      if (ch !== '.' && col >= 0 && col < grid[y].length) grid[y][col] = colors[ch]
    })
  })
}

// A grid of dot colors (null = empty), `columns` dots wide, with `count`
// mochi hopping about. Newer ones are drawn behind older ones, so a
// newcomer never changes how the others look.
export function scene({ count, frame, seed, columns }) {
  const grid = Array.from({ length: HEIGHT }, () => Array(columns).fill(null))
  for (let index = count - 1; index >= 0; index--) {
    const { x, dir, moved } = creatureAt({ seed, index, frame, width: columns, size: SIZE })
    const pose = SPRITES.mochi[poseFor({ moved, x })]
    const colors = { k: bodyColor({ kind: kindOf({ seed, index }), frame, index }), e: PALETTE.e }
    stamp(grid, dir < 0 ? mirror(pose) : pose, x, colors)
  }
  return grid
}

// The horde as terminal cells, `columns` cells wide, eyes left as dents.
export function drawHorde({ count, frame, seed, columns }) {
  return toCells(scene({ count, frame, seed, columns: columns * DOTS_ACROSS }), { unlit: UNLIT })
}
