// 絵文字表示の仕様（node --test tests/unit/*.spec.mjs）
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { emojiLine, lineWidth } from '../../hooks/emoji.js'

// 期待値は実装を使わずに数える（絵文字は端末で2マス）
const widthOf = (line) => [...line].reduce((n, ch) => n + (ch.codePointAt(0) > 0xffff ? 2 : 1), 0)
const mochiIn = (line) => (line.match(/🍡/g) ?? []).length
const line = (count, frame = 0, { seed = 1, width = 40 } = {}) => emojiLine({ count, frame, seed, width })

describe('emojiLine: ドット絵が描けない画面での絵文字表示', () => {
  test('もち以外は空白だけ', () => {
    assert.equal(line(4).replace(/🍡/g, '').trim(), '')
  })
  test('0匹なら空っぽ', () => {
    assert.equal(line(0), '')
  })
  test('場所が足りる限り、ぶつかっても全員表示される', () => {
    for (let frame = 0; frame < 50; frame++) {
      assert.equal(mochiIn(line(8, frame, { seed: 3 })), 8, `frame ${frame}`)
    }
  })
  test('時間がたつと並びが変わる', () => {
    assert.notEqual(line(4, 0), line(4, 6))
  })
  test('もちが多すぎても指定の幅からはみ出さない', () => {
    for (let frame = 0; frame < 30; frame++) {
      assert.ok(widthOf(line(12, frame, { seed: 2, width: 20 })) <= 20, `frame ${frame}`)
    }
  })
  test('入りきらない分は出さない(幅8マスなら多くて4匹)', () => {
    for (let frame = 0; frame < 30; frame++) {
      const shown = mochiIn(line(12, frame, { seed: 2, width: 8 }))
      assert.ok(shown >= 1 && shown <= 4, `frame ${frame}: ${shown}`)
    }
  })
})

describe('lineWidth: 絵文字の列に使う幅', () => {
  test('空いている幅を使うが、8マス未満にも60マス超にもしない', () => {
    assert.deepEqual([3, 40, 200].map(lineWidth), [8, 40, 60])
  })
})
