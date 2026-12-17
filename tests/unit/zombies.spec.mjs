// Unit tests for the pure logic (run with: node --test tests/unit)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  contextTokens,
  usageRatio,
  zombieCount,
  mood,
  hordeLine,
  formatTokens,
} from '../../hooks/zombies.js'

test('contextTokens: input + cache read + cache write', () => {
  assert.equal(
    contextTokens({ input_tokens: 10, cache_read_input_tokens: 200, cache_creation_input_tokens: 30, output_tokens: 999 }),
    240,
  )
})

test('contextTokens: missing usage is null', () => {
  assert.equal(contextTokens(null), null)
  assert.equal(contextTokens(undefined), null)
})

test('contextTokens: missing fields count as 0', () => {
  assert.equal(contextTokens({ input_tokens: 5 }), 5)
})

test('usageRatio: tokens / fullAt', () => {
  assert.equal(usageRatio(100_000, 400_000), 0.25)
})

test('usageRatio: clamps to 0..1', () => {
  assert.equal(usageRatio(-5, 400_000), 0)
  assert.equal(usageRatio(500_000, 400_000), 1)
})

test('zombieCount: no context means no zombies', () => {
  assert.equal(zombieCount(0, 12), 0)
})

test('zombieCount: any context brings at least one zombie', () => {
  assert.equal(zombieCount(0.001, 12), 1)
})

test('zombieCount: grows with usage up to the max', () => {
  assert.equal(zombieCount(0.5, 12), 6)
  assert.equal(zombieCount(1, 12), 12)
})

test('zombieCount: never more than max', () => {
  assert.equal(zombieCount(1.5, 12), 12)
})

test('mood: calm below 50%, crowded below 80%, danger from 80%', () => {
  assert.equal(mood(0.49), 'calm')
  assert.equal(mood(0.5), 'crowded')
  assert.equal(mood(0.79), 'crowded')
  assert.equal(mood(0.8), 'danger')
})

test('hordeLine: zombies chase the survivor', () => {
  const line = hordeLine({ count: 3, frame: 0, ratio: 0.25, width: 30 })
  assert.equal((line.match(/🧟/g) ?? []).length, 3)
  assert.ok(line.endsWith('🏃'))
})

test('hordeLine: the gap to the survivor shrinks as context fills', () => {
  const far = hordeLine({ count: 2, frame: 0, ratio: 0.1, width: 40 })
  const near = hordeLine({ count: 2, frame: 0, ratio: 0.7, width: 40 })
  const gap = (s) => s.length - s.trimEnd().length + (s.split('🧟').pop().length)
  assert.ok(gap(near) < gap(far))
})

test('hordeLine: the horde shuffles between frames', () => {
  const a = hordeLine({ count: 4, frame: 0, ratio: 0.3, width: 40 })
  const b = hordeLine({ count: 4, frame: 1, ratio: 0.3, width: 40 })
  assert.notEqual(a, b)
})

test('hordeLine: caught when full', () => {
  const line = hordeLine({ count: 12, frame: 0, ratio: 1, width: 60 })
  assert.ok(line.endsWith('💀'))
  assert.ok(!line.includes('🏃'))
})

test('hordeLine: never wider than width (emoji count as 2 columns)', () => {
  for (const ratio of [0.05, 0.5, 0.95, 1]) {
    for (const frame of [0, 1]) {
      const line = hordeLine({ count: 12, frame, ratio, width: 20 })
      const cols = [...line].reduce((n, ch) => n + (ch.codePointAt(0) > 0xffff ? 2 : 1), 0)
      assert.ok(cols <= 20, `ratio ${ratio} frame ${frame}: ${cols} cols`)
    }
  }
})

test('formatTokens: compact k / M notation', () => {
  assert.equal(formatTokens(950), '950')
  assert.equal(formatTokens(12_345), '12k')
  assert.equal(formatTokens(400_000), '400k')
  assert.equal(formatTokens(1_000_000), '1M')
})
