// コンテキスト量の計算の仕様（node --test tests/unit/*.spec.mjs）
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { contextTokens, usageRatio, zombieCount, formatTokens, band } from '../../hooks/context.js'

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

describe('zombieCount: 埋まり具合に応じてゾンビが増える', () => {
  test('空っぽならゾンビはいない', () => {
    assert.equal(zombieCount(0, 12), 0)
  })
  test('少しでも使えば1体は出る', () => {
    assert.equal(zombieCount(0.001, 12), 1)
  })
  test('半分で最大数の半分、満タンで最大数', () => {
    assert.equal(zombieCount(0.5, 12), 6)
    assert.equal(zombieCount(1, 12), 12)
  })
  test('最大数を超えては増えない', () => {
    assert.equal(zombieCount(1.5, 12), 12)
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
})
