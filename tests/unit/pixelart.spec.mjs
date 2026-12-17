// Unit tests for the pixel-art horde (run with: node --test tests/unit/*.spec.mjs)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_COLOR,
  PALETTE,
  SPRITES,
  toCells,
  packCells,
  scene,
  sceneColumns,
} from '../../hooks/pixelart.js'

const EYE = PALETTE.r
const SKULL = PALETTE.w
const unpack = (b64) => [...new Uint32Array(new Uint8Array(Buffer.from(b64, 'base64')).buffer)]
const count = (grid, color) => grid.flat().filter((c) => c === color).length
const firstColumnWith = (grid, color) => {
  for (let x = 0; x < grid[0].length; x++) if (grid.some((row) => row[x] === color)) return x
  return -1
}
const lastColumnWith = (grid, color) => {
  for (let x = grid[0].length - 1; x >= 0; x--) if (grid.some((row) => row[x] === color)) return x
  return -1
}

test('toCells: two pixels share one cell as a half block', () => {
  const R = 0xff0000
  const B = 0x0000ff
  const cells = toCells([
    [R, null, R, null],
    [B, B, null, null],
  ])
  assert.deepEqual(cells, [[
    ['▀', R, B],
    ['▄', B, DEFAULT_COLOR],
    ['▀', R, DEFAULT_COLOR],
    [' ', DEFAULT_COLOR, DEFAULT_COLOR],
  ]])
})

test('packCells: three numbers per cell, base64 of uint32', () => {
  const b64 = packCells([[['▀', 0x112233, DEFAULT_COLOR], [' ', DEFAULT_COLOR, DEFAULT_COLOR]]])
  assert.deepEqual(unpack(b64), [0x2580, 0x112233, DEFAULT_COLOR, 0x20, DEFAULT_COLOR, DEFAULT_COLOR])
})

test('sprites: zombies and the survivor have walking frames that differ', () => {
  assert.notDeepEqual(SPRITES.zombie[0], SPRITES.zombie[1])
  assert.notDeepEqual(SPRITES.survivor[0], SPRITES.survivor[1])
})

test('sprites: every frame is the same height (8 pixels)', () => {
  for (const frames of Object.values(SPRITES)) for (const f of frames) assert.equal(f.length, 8)
})

test('scene: one red eye per zombie', () => {
  const grid = scene({ count: 5, frame: 0, ratio: 0.4, columns: 80 })
  assert.equal(count(grid, EYE), 5)
})

test('scene: 8 pixels tall, as wide as asked', () => {
  const grid = scene({ count: 3, frame: 0, ratio: 0.3, columns: 50 })
  assert.equal(grid.length, 8)
  assert.ok(grid.every((row) => row.length === 50))
})

test('scene: the horde walks between frames', () => {
  const a = scene({ count: 4, frame: 0, ratio: 0.3, columns: 60 })
  const b = scene({ count: 4, frame: 1, ratio: 0.3, columns: 60 })
  assert.notDeepEqual(a, b)
})

test('scene: the survivor runs ahead, closer as the context fills', () => {
  const SHIRT = PALETTE.s
  const far = scene({ count: 2, frame: 0, ratio: 0.1, columns: 80 })
  const near = scene({ count: 2, frame: 0, ratio: 0.7, columns: 80 })
  const gap = (g) => firstColumnWith(g, SHIRT) - lastColumnWith(g, EYE)
  assert.ok(gap(far) > 0)
  assert.ok(gap(near) < gap(far))
})

test('scene: at 100% the survivor is caught and a skull appears', () => {
  const grid = scene({ count: 6, frame: 0, ratio: 1, columns: 80 })
  assert.equal(count(grid, PALETTE.s), 0)
  assert.ok(count(grid, SKULL) > 0)
})

test('scene: too many zombies for the width are left out, never overflow', () => {
  const grid = scene({ count: 40, frame: 0, ratio: 0.9, columns: 30 })
  assert.ok(grid.every((row) => row.length === 30))
  assert.ok(count(grid, EYE) >= 1)
})

test('sceneColumns: as wide as there is room for, capped at 72', () => {
  assert.equal(sceneColumns(200), 72)
  assert.equal(sceneColumns(40), 40)
  assert.equal(sceneColumns(3), 12)
})
