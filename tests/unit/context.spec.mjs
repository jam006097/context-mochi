// コンテキスト量の計算の仕様（node --test tests/unit/*.spec.mjs）
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { contextTokens, usageRatio, creatureCount, formatTokens, band, windowFromModel, windowFromUsage, contextWindow, FALLBACK_WINDOW } from '../../hooks/context.js'

describe('contextTokens: 1回のリクエストでモデルが読んだ量をコンテキスト量とみなす', () => {
  test('入力・キャッシュ読み込み・キャッシュ書き込みを足し、出力は数えない', () => {
    const usage = { input_tokens: 10, cache_read_input_tokens: 200, cache_creation_input_tokens: 30, output_tokens: 999 }
    assert.equal(contextTokens(usage), 240)
  })
  test('欠けている項目は0として扱う', () => {
    assert.equal(contextTokens({ input_tokens: 5 }), 5)
  })
  test('使用量が届かなければ「わからない」(null)を返す', () => {
    assert.equal(contextTokens(null), null)
    assert.equal(contextTokens(undefined), null)
  })
})

describe('usageRatio: 上限に対してどれだけ埋まったか', () => {
  test('上限40万に対して10万なら25%', () => {
    assert.equal(usageRatio(100_000, 400_000), 0.25)
  })
  test('上限を超えても100%止まり、マイナスにはならない', () => {
    assert.equal(usageRatio(500_000, 400_000), 1)
    assert.equal(usageRatio(-5, 400_000), 0)
  })
})

describe('creatureCount: 埋まり具合に応じてゾンビが増える', () => {
  test('空っぽならゾンビはいない', () => {
    assert.equal(creatureCount(0, 12), 0)
  })
  test('少しでも使えば1体は出る', () => {
    assert.equal(creatureCount(0.001, 12), 1)
  })
  test('半分で最大数の半分、満タンで最大数', () => {
    assert.equal(creatureCount(0.5, 12), 6)
    assert.equal(creatureCount(1, 12), 12)
  })
  test('最大数を超えては増えない', () => {
    assert.equal(creatureCount(1.5, 12), 12)
  })
})

describe('formatTokens: トークン数を短く表す', () => {
  test('千未満はそのまま、千以上はk、百万以上はM', () => {
    assert.deepEqual([950, 12_345, 400_000, 1_000_000].map(formatTokens), ['950', '12k', '400k', '1M'])
  })
})

describe('band: プロンプトの上に出す帯の中身', () => {
  const at = (tokens) => band({ tokens, fullAt: 400_000, maxZombies: 12 })

  test('まだコンテキストが無ければ帯は出さない', () => {
    assert.equal(at(0), null)
  })
  test('半分使ったら、ゾンビ6体と「50% 200k/400k」', () => {
    assert.deepEqual(at(200_000), { ratio: 0.5, count: 6, color: 'yellow', bold: false, label: '50% 200k/400k' })
  })
  test('50%未満は緑、80%未満は黄、80%からは太字の赤', () => {
    const looks = [199_999, 200_000, 319_999, 320_000].map((t) => [at(t).color, at(t).bold])
    assert.deepEqual(looks, [['green', false], ['yellow', false], ['yellow', false], ['red', true]])
  })
  test('上限を超えても100%と表示する', () => {
    assert.equal(at(600_000).label, '100% 600k/400k')
  })
  test('%は切り捨て(ステータスラインと同じ数字になるように)', () => {
    const shown = band({ tokens: 117_000, fullAt: 1_000_000, maxZombies: 12 })
    assert.equal(shown.label, '11% 117k/1M')
  })
})

describe('windowFromModel: モデル名からコンテキストの大きさを読む', () => {
  test('[1m] の付いたモデルは100万', () => {
    assert.equal(windowFromModel('claude-opus-5-5[1m]'), 1_000_000)
    assert.equal(windowFromModel('opus[1M]'), 1_000_000)
  })
  test('印がなければわからない(null)', () => {
    assert.equal(windowFromModel('claude-opus-5-5'), null)
    assert.equal(windowFromModel(undefined), null)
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
})

describe('contextWindow: 何トークンで100%とみなすか', () => {
  test('設定した数があればそれを使う', () => {
    assert.equal(contextWindow({ configured: 400_000, reported: 1_000_000, model: 'x[1m]' }), 400_000)
  })
  test('設定がなければ Claude Code が教えてくれた大きさ', () => {
    assert.equal(contextWindow({ configured: 0, reported: 200_000, model: 'x[1m]' }), 200_000)
  })
  test('それもなければモデル名から', () => {
    assert.equal(contextWindow({ configured: 0, reported: null, model: 'x[1m]' }), 1_000_000)
  })
  test('何もわからなければ100万', () => {
    assert.equal(contextWindow({}), FALLBACK_WINDOW)
    assert.equal(FALLBACK_WINDOW, 1_000_000)
  })
})
