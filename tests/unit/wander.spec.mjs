// Unit tests for how each zombie shambles (run with: node --test tests/unit/*.spec.mjs)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { random, zombieX, facing } from '../../hooks/wander.js'

const WIDTH = 60
const SIZE = 6
const ROOM = WIDTH - SIZE
const path = (seed, i, frames, width = WIDTH, size = SIZE) =>
  Array.from({ length: frames }, (_, f) => zombieX({ seed, index: i, frame: f, width, size }))
const moves = (xs) => xs.slice(1).map((x, k) => x - xs[k])

// Legs: stretches of steps in one direction. A leg that ends at a wall was
// cut short by it.
function legs(xs) {
  const out = []
  let dir = 0
  let length = 0
  for (let k = 1; k < xs.length; k++) {
    const d = Math.sign(xs[k] - xs[k - 1])
    if (d === 0) continue
    if (d !== dir && dir !== 0) {
      out.push({ length, atWall: xs[k - 1] === 0 || xs[k - 1] === ROOM })
      length = 0
    }
    dir = d
    length += 1
  }
  return out.slice(1) // the first leg may have started before frame 0
}

const manyLegs = () => Array.from({ length: 12 }, (_, i) => legs(path(7, i, 1500))).flat()

test('random: same seed and key give the same number in 0..1', () => {
  const a = random(42, 7)
  assert.equal(a, random(42, 7))
  assert.ok(a >= 0 && a < 1)
  assert.notEqual(a, random(43, 7))
})

test('zombieX: stays inside the strip', () => {
  for (let i = 0; i < 12; i++) {
    for (const x of path(5, i, 600, 40, 6)) assert.ok(x >= 0 && x <= 34, `x=${x}`)
  }
})

test('zombieX: one slow step at a time, never two frames in a row', () => {
  const d = moves(path(1, 0, 600))
  assert.ok(d.every((s) => Math.abs(s) <= 1))
  for (let k = 1; k < d.length; k++) assert.ok(!(d[k] !== 0 && d[k - 1] !== 0), `frame ${k}`)
})

test('zombieX: walks 3 or 4 steps before turning, most of the time', () => {
  const all = manyLegs()
  const usual = all.filter((l) => l.length === 3 || l.length === 4)
  assert.ok(usual.length / all.length >= 0.5, `${usual.length}/${all.length}`)
})

test('zombieX: never turns after only 1 or 2 steps unless it hits a wall', () => {
  for (const l of manyLegs()) assert.ok(l.length >= 3 || l.atWall, JSON.stringify(l))
})

test('zombieX: now and then keeps going for a long stretch', () => {
  assert.ok(manyLegs().some((l) => l.length >= 8))
})

test('zombieX: stops for a moment now and then', () => {
  const xs = path(1, 0, 600)
  let still = 0
  let longest = 0
  for (let k = 1; k < xs.length; k++) {
    still = xs[k] === xs[k - 1] ? still + 1 : 0
    longest = Math.max(longest, still)
  }
  assert.ok(longest >= 3)
})

test('zombieX: each zombie has its own path', () => {
  assert.notDeepEqual(path(1, 0, 100), path(1, 1, 100))
})

test('zombieX: same seed, same dance (testable); new seed, new dance', () => {
  assert.deepEqual(path(9, 3, 80), path(9, 3, 80))
  assert.notDeepEqual(path(9, 3, 80), path(10, 3, 80))
})

test('zombieX: asking for an earlier frame gives the same answer again', () => {
  const later = zombieX({ seed: 4, index: 2, frame: 300, width: WIDTH, size: SIZE })
  const early = zombieX({ seed: 4, index: 2, frame: 10, width: WIDTH, size: SIZE })
  assert.equal(zombieX({ seed: 4, index: 2, frame: 10, width: WIDTH, size: SIZE }), early)
  assert.equal(zombieX({ seed: 4, index: 2, frame: 300, width: WIDTH, size: SIZE }), later)
})

test('facing: looks where it is going', () => {
  const xs = path(2, 0, 400)
  for (let f = 1; f < 400; f++) {
    const dir = facing({ seed: 2, index: 0, frame: f, width: WIDTH, size: SIZE })
    if (xs[f] > xs[f - 1]) assert.equal(dir, 1)
    if (xs[f] < xs[f - 1]) assert.equal(dir, -1)
  }
})
