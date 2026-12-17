// Unit tests for how each zombie shambles (run with: node --test tests/unit/*.spec.mjs)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { random, zombieX, facing } from '../../hooks/wander.js'

const path = (seed, i, frames, width = 60, size = 6) =>
  Array.from({ length: frames }, (_, f) => zombieX({ seed, index: i, frame: f, width, size }))
const steps = (xs) => xs.slice(1).map((x, k) => x - xs[k])

test('random: same seed and key give the same number in 0..1', () => {
  const a = random(42, 7)
  assert.equal(a, random(42, 7))
  assert.ok(a >= 0 && a < 1)
  assert.notEqual(a, random(43, 7))
})

test('zombieX: stays inside the strip', () => {
  for (let i = 0; i < 20; i++) {
    for (const x of path(5, i, 300, 40, 6)) assert.ok(x >= 0 && x <= 34, `x=${x}`)
  }
})

test('zombieX: wanders both left and right', () => {
  const d = steps(path(1, 0, 300))
  assert.ok(d.some((s) => s > 0))
  assert.ok(d.some((s) => s < 0))
})

test('zombieX: irregular, with pauses and lurches', () => {
  const d = steps(path(1, 0, 300))
  assert.ok(d.some((s) => s === 0), 'pauses')
  assert.ok(d.some((s) => Math.abs(s) >= 2), 'lurches')
  assert.ok(new Set(d).size >= 4, 'not one steady gait')
})

test('zombieX: each zombie has its own path', () => {
  assert.notDeepEqual(path(1, 0, 100), path(1, 1, 100))
})

test('zombieX: same seed, same dance (testable); new seed, new dance', () => {
  assert.deepEqual(path(9, 3, 50), path(9, 3, 50))
  assert.notDeepEqual(path(9, 3, 50), path(10, 3, 50))
})

test('facing: looks where it is going, keeps looking while it pauses', () => {
  const xs = path(2, 0, 300)
  for (let f = 1; f < 300; f++) {
    const dir = facing({ seed: 2, index: 0, frame: f, width: 60, size: 6 })
    if (xs[f] > xs[f - 1]) assert.equal(dir, 1)
    if (xs[f] < xs[f - 1]) assert.equal(dir, -1)
  }
})
