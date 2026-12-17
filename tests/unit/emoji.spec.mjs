// 絵文字表示の仕様（node --test tests/unit/*.spec.mjs）
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { emojiLine, lineWidth } from '../../hooks/emoji.js'

// 期待値は実装を使わずに数える（絵文字は端末で2マス）
const widthOf = (line) => [...line].reduce((n, ch) => n + (ch.codePointAt(0) > 0xffff ? 2 : 1), 0)
const zombiesIn = (line) => (line.match(/🧟/g) ?? []).length

describe('emojiLine: ドット絵が描けない画面での絵文字表示', () => {
  test('ゾンビ以外は空白だけ', () => {
    const line = emojiLine({ count: 4, frame: 0, seed: 1, width: 40 })
    assert.equal(line.replace(/🧟/g, '').trim(), '')
  })
  test('場所が足りる限り、ぶつかっても全員表示される', () => {
    for (let frame = 0; frame < 50; frame++) {
      assert.equal(zombiesIn(emojiLine({ count: 8, frame, seed: 3, width: 40 })), 8, `frame ${frame}`)
    }
  })
  test('時間がたつと並びが変わる', () => {
    const before = emojiLine({ count: 4, frame: 0, seed: 1, width: 40 })
    const after = emojiLine({ count: 4, frame: 6, seed: 1, width: 40 })
    assert.notEqual(before, after)
  })
  test('ゾンビが多すぎても指定の幅からはみ出さない', () => {
    for (let frame = 0; frame < 30; frame++) {
      assert.ok(widthOf(emojiLine({ count: 12, frame, seed: 2, width: 20 })) <= 20, `frame ${frame}`)
    }
  })
})

describe('lineWidth: 絵文字の列に使う幅', () => {
  test('空いている幅を使うが、8マス未満にも60マス超にもしない', () => {
    assert.deepEqual([3, 40, 200].map(lineWidth), [8, 40, 60])
  })
})
