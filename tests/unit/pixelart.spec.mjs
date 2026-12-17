// Unit tests for the pixel-art horde (run with: node --test tests/unit/*.spec.mjs)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_COLOR,
  PALETTE,
  SPRITES,
  mirror,
  toCells,
  packCells,
  scene,
  sceneColumns,
} from '../../hooks/pixelart.js'

const EYE = PALETTE.r
const unpack = (b64) => [...new Uint32Array(new Uint8Array(Buffer.from(b64, 'base64')).buffer)]
const count = (grid, color) => grid.flat().filter((c) => c === color).length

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

test('sprites: a zombie has a standing pose and two shambling steps', () => {
  assert.equal(SPRITES.zombie.length, 3)
  const [stand, a, b] = SPRITES.zombie
  assert.notDeepEqual(stand, a)
  assert.notDeepEqual(a, b)
})

test('sprites: every pose is 8 pixels tall and the same width', () => {
  for (const pose of SPRITES.zombie) {
    assert.equal(pose.length, 8)
    assert.ok(pose.every((row) => row.length === pose[0].length))
  }
})

test('mirror: a zombie walking left is drawn flipped', () => {
  assert.deepEqual(mirror(['ab.', '.cd']), ['.ba', 'dc.'])
})

const at = (count, frame = 0, seed = 1, columns = 60) => scene({ count, frame, seed, columns })
const filled = (grid) => grid.flat().filter((c) => c !== null).length

test('scene: 8 pixels tall, as wide as asked', () => {
  const grid = at(3, 0, 1, 50)
  assert.equal(grid.length, 8)
  assert.ok(grid.every((row) => row.length === 50))
})

test('scene: no zombies, nothing drawn', () => {
  assert.equal(filled(at(0)), 0)
})

test('scene: more zombies crowd the strip', () => {
  assert.ok(filled(at(8)) > filled(at(1)))
  assert.ok(count(at(1), EYE) >= 1)
})

test('scene: a new zombie joins without moving the others', () => {
  for (let n = 1; n < 10; n++) {
    const before = at(n, 17)
    const after = at(n + 1, 17)
    before.forEach((row, y) =>
      row.forEach((c, x) => {
        if (c !== null) assert.equal(after[y][x], c, `n=${n} x=${x} y=${y}`)
      }),
    )
  }
})

test('scene: the crowd keeps shambling over time', () => {
  assert.notDeepEqual(at(5, 0), at(5, 3))
})

test('scene: same seed, same crowd; new seed, new crowd', () => {
  assert.deepEqual(at(5, 7, 3), at(5, 7, 3))
  assert.notDeepEqual(at(5, 7, 3), at(5, 7, 4))
})

test('sceneColumns: as wide as there is room for, capped at 72', () => {
  assert.equal(sceneColumns(200), 72)
  assert.equal(sceneColumns(40), 40)
  assert.equal(sceneColumns(3), 12)
})
