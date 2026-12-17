// Unit tests for the pure logic (run with: node --test tests/unit)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  contextTokens,
  usageRatio,
  zombieCount,
  mood,
  emojiLine,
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

const cols = (line) => [...line].reduce((n, ch) => n + (ch.codePointAt(0) > 0xffff ? 2 : 1), 0)
const zombies = (line) => (line.match(/🧟/g) ?? []).length

test('emojiLine: zombies scattered across the line, nobody else', () => {
  const line = emojiLine({ count: 4, frame: 0, seed: 1, width: 40 })
  assert.equal(zombies(line), 4)
  assert.equal(line.replace(/🧟/g, '').trim(), '')
})

test('emojiLine: every zombie shows while there is room, even when two meet', () => {
  for (let frame = 0; frame < 50; frame++) {
    assert.equal(zombies(emojiLine({ count: 8, frame, seed: 3, width: 40 })), 8)
  }
})

test('emojiLine: the zombies shuffle about over time', () => {
  const a = emojiLine({ count: 4, frame: 0, seed: 1, width: 40 })
  const b = emojiLine({ count: 4, frame: 6, seed: 1, width: 40 })
  assert.notEqual(a, b)
})

test('emojiLine: never wider than width (emoji count as 2 columns)', () => {
  for (let frame = 0; frame < 30; frame++) {
    assert.ok(cols(emojiLine({ count: 12, frame, seed: 2, width: 20 })) <= 20)
  }
})

test('formatTokens: compact k / M notation', () => {
  assert.equal(formatTokens(950), '950')
  assert.equal(formatTokens(12_345), '12k')
  assert.equal(formatTokens(400_000), '400k')
  assert.equal(formatTokens(1_000_000), '1M')
})
