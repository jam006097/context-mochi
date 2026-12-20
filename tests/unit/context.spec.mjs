// コンテキスト量と帯の中身の仕様（node --test tests/unit/*.spec.mjs）
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { contextTokens, clearsContext, usageRatio, creatureCount, formatTokens, band } from '../../hooks/context.js'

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

describe('clearsContext: コンテキストが空になる始まり方', () => {
  test('/clear と自動圧縮(compact)で空になる', () => {
    assert.equal(clearsContext('clear'), true)
    assert.equal(clearsContext('compact'), true)
  })
  test('起動や再開(resume)では空にならない', () => {
    for (const source of ['startup', 'resume', undefined]) assert.equal(clearsContext(source), false, String(source))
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

describe('creatureCount: 埋まり具合に応じてもちが増える', () => {
  test('空っぽ(やマイナス)ならもちはいない', () => {
    assert.equal(creatureCount(0, 12), 0)
    assert.equal(creatureCount(-0.5, 12), 0)
  })
  test('少しでも使えば1匹は出る', () => {
    assert.equal(creatureCount(0.001, 12), 1)
  })
  test('区切り(12分の1)をちょうど越えたところで1匹増える', () => {
    assert.equal(creatureCount(1 / 12, 12), 1)
    assert.equal(creatureCount(1 / 12 + 0.0001, 12), 2)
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
  test('区切りの前後', () => {
    assert.deepEqual([999, 1000, 1_250_000].map(formatTokens), ['999', '1k', '1.3M'])
  })
  test('100万の手前で四捨五入すると1Mになるときは、1000kではなく1Mと書く', () => {
    assert.deepEqual([999_499, 999_500, 999_999].map(formatTokens), ['999k', '1M', '1M'])
  })
})

describe('band: プロンプトの上に出す帯の中身', () => {
  const at = (tokens) => band({ tokens, fullAt: 400_000, maxMochi: 12 })

  test('まだコンテキストが無ければ帯は出さない', () => {
    assert.equal(at(0), null)
    assert.equal(at(-1), null)
  })
  test('半分使ったら、もち6匹と「50% 200k/400k」', () => {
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
    const label = (tokens) => band({ tokens, fullAt: 1_000_000, maxMochi: 12 }).label
    assert.equal(label(117_000), '11% 117k/1M')
    assert.equal(label(999_999), '99% 1M/1M')
  })
})
