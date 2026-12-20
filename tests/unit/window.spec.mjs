// 何トークンで100%とみなすかの仕様（node --test tests/unit/*.spec.mjs）
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { windowFromModel, windowFromUsage, contextWindow, FALLBACK_WINDOW } from '../../hooks/window.js'

describe('windowFromModel: モデル名からコンテキストの大きさを読む', () => {
  test('[1m] の付いたモデルは100万(大文字でも)', () => {
    assert.equal(windowFromModel('claude-opus-5-5[1m]'), 1_000_000)
    assert.equal(windowFromModel('opus[1M]'), 1_000_000)
  })
  test('印がなければ、文字列でなければ、わからない(null)', () => {
    assert.equal(windowFromModel('claude-opus-5-5'), null)
    assert.equal(windowFromModel(undefined), null)
    assert.equal(windowFromModel(42), null)
  })
})

describe('windowFromUsage: Claude Code が教えてくれる大きさを拾う', () => {
  test('名前に window を含む数を使う', () => {
    assert.equal(windowFromUsage({ contextWindowSize: 1_000_000 }), 1_000_000)
    assert.equal(windowFromUsage({ context_window_size: 200_000 }), 200_000)
  })
  test('window の中に入っている大きさも拾う', () => {
    assert.equal(windowFromUsage({ contextWindow: { used: 117_000, size: 1_000_000 } }), 1_000_000)
    assert.equal(windowFromUsage({ context: { window: { max: 200_000 } } }), 200_000)
  })
  test('自動圧縮の目安(compact)は大きさとみなさない', () => {
    assert.equal(windowFromUsage({ autoCompactWindow: 850_000, contextWindowSize: 1_000_000 }), 1_000_000)
    assert.equal(windowFromUsage({ autoCompactWindow: 850_000 }), null)
  })
  test('使った量(tokens や used)を大きさと取り違えない', () => {
    assert.equal(windowFromUsage({ contextWindow: { tokens: 117_000, used: 117_000, size: 1_000_000 } }), 1_000_000)
  })
  test('何も教えてくれなければ null(小さすぎる数や関係ない数は使わない)', () => {
    assert.equal(windowFromUsage(undefined), null)
    assert.equal(windowFromUsage({}), null)
    assert.equal(windowFromUsage({ contextWindow: 3 }), null)
    assert.equal(windowFromUsage({ totalInputTokens: 900_000 }), null)
  })
  test('数でない値(無限大や文字列)は使わない', () => {
    assert.equal(windowFromUsage({ contextWindow: Infinity }), null)
    assert.equal(windowFromUsage({ contextWindow: '200000' }), null)
  })
  test('深すぎるところ(4段より下)までは探さない', () => {
    assert.equal(windowFromUsage({ a: { b: { c: { contextWindow: 200_000 } } } }), 200_000)
    assert.equal(windowFromUsage({ a: { b: { c: { d: { contextWindow: 200_000 } } } } }), null)
  })
})

describe('contextWindow: 何トークンで100%とみなすか', () => {
  test('設定した数があればそれを使う(文字列でも)', () => {
    assert.equal(contextWindow({ configured: 400_000, reported: 1_000_000, model: 'x[1m]' }), 400_000)
    assert.equal(contextWindow({ configured: '200000' }), 200_000)
  })
  test('設定が0以下なら Claude Code が教えてくれた大きさ', () => {
    assert.equal(contextWindow({ configured: 0, reported: 200_000, model: 'x[1m]' }), 200_000)
    assert.equal(contextWindow({ configured: -5, reported: 200_000 }), 200_000)
  })
  test('それもなければ(小さすぎる数もだめ)モデル名から', () => {
    assert.equal(contextWindow({ configured: 0, reported: null, model: 'x[1m]' }), 1_000_000)
    assert.equal(contextWindow({ reported: 500, model: 'x[1m]' }), 1_000_000)
  })
  test('何もわからなければ100万', () => {
    assert.equal(contextWindow({}), FALLBACK_WINDOW)
    assert.equal(contextWindow(), FALLBACK_WINDOW)
    assert.equal(FALLBACK_WINDOW, 1_000_000)
  })
})
