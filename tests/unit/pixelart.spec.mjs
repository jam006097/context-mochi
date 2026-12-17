// ターミナル用ドット絵の仕様（node --test tests/unit/*.spec.mjs）
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { zombieAt } from '../../hooks/wander.js'
import { DEFAULT_COLOR, PALETTE, SPRITES, mirror, toCells, packCells, scene, sceneColumns } from '../../hooks/pixelart.js'

const RED = 0xff0000
const BLUE = 0x0000ff

describe('toCells: 縦2ドットを1文字(半角ブロック)にまとめる', () => {
  test('上下とも色あり→▀(上の色を文字色、下の色を背景色)', () => {
    assert.deepEqual(toCells([[RED], [BLUE]]), [[['▀', RED, BLUE]]])
  })
  test('上だけ→▀、下だけ→▄、どちらもなし→空白', () => {
    assert.deepEqual(toCells([[RED, null, null], [null, BLUE, null]]), [[
      ['▀', RED, DEFAULT_COLOR],
      ['▄', BLUE, DEFAULT_COLOR],
      [' ', DEFAULT_COLOR, DEFAULT_COLOR],
    ]])
  })
})

describe('packCells: Rasterが受け取る形(1マス3つのuint32をbase64)にする', () => {
  // 期待値はNode標準のBufferで読み戻して確かめる（自前のbase64に頼らない）
  const decode = (b64) => [...new Uint32Array(new Uint8Array(Buffer.from(b64, 'base64')).buffer)]
  test('文字コード・文字色・背景色の順に並ぶ', () => {
    const packed = packCells([[['▀', 0x112233, DEFAULT_COLOR], [' ', DEFAULT_COLOR, DEFAULT_COLOR]]])
    assert.deepEqual(decode(packed), [0x2580, 0x112233, DEFAULT_COLOR, 0x20, DEFAULT_COLOR, DEFAULT_COLOR])
  })
  test('どんな長さでも標準のbase64と同じ文字列になる', () => {
    for (let n = 1; n <= 4; n++) {
      const cells = [Array.from({ length: n }, (_, i) => ['▀', i * 0x10101, DEFAULT_COLOR])]
      const numbers = cells.flat().flatMap(([ch, fg, bg]) => [ch.codePointAt(0), fg, bg])
      assert.equal(packCells(cells), Buffer.from(Uint32Array.from(numbers).buffer).toString('base64'))
    }
  })
})

describe('mirror: 左へ歩くゾンビは左右反転して描く', () => {
  test('各行を左右逆にする', () => {
    assert.deepEqual(mirror(['ab.', '.cd']), ['.ba', 'dc.'])
  })
})

describe('SPRITES: ゾンビの絵のデータ', () => {
  test('どのポーズも同じ大きさ(高さ8ドット)で、パレットにない色を使っていない', () => {
    const size = [SPRITES.zombie[0].length, SPRITES.zombie[0][0].length]
    for (const pose of SPRITES.zombie) {
      assert.equal(pose.length, 8)
      assert.ok(pose.every((row) => row.length === size[1]))
      assert.ok(pose.every((row) => /^[.gbrp]+$/.test(row)))
    }
  })
})

const draw = ({ count, frame = 0, seed = 1, columns = 60 }) => scene({ count, frame, seed, columns })
const painted = (grid) => grid.flat().filter((c) => c !== null).length

describe('scene: ゾンビがうろつく帯のドット', () => {
  test('高さ8ドット、指定した幅で描く', () => {
    const grid = draw({ count: 3, columns: 50 })
    assert.equal(grid.length, 8)
    assert.ok(grid.every((row) => row.length === 50))
  })
  test('ゾンビが0体なら何も描かない', () => {
    assert.equal(painted(draw({ count: 0 })), 0)
  })
  test('ゾンビが増えるほど帯が埋まる', () => {
    assert.ok(painted(draw({ count: 8 })) > painted(draw({ count: 1 })))
  })
  test('新しいゾンビが加わっても、いたゾンビの見た目は変わらない(新入りは後ろに描く)', () => {
    for (let n = 1; n < 10; n++) {
      const before = draw({ count: n, frame: 17 })
      const after = draw({ count: n + 1, frame: 17 })
      before.forEach((row, y) =>
        row.forEach((c, x) => {
          if (c !== null) assert.equal(after[y][x], c, `n=${n} x=${x} y=${y}`)
        }),
      )
    }
  })
  test('進む向きに顔(赤い目)を向けている', () => {
    const looks = (frame) => {
      const grid = draw({ count: 1, frame })
      const cols = (pred) => grid[0].map((_, x) => x).filter((x) => grid.some((row) => pred(row[x])))
      const body = cols((c) => c !== null)
      const eye = cols((c) => c === PALETTE.r)[0]
      return eye > (body[0] + body.at(-1)) / 2 ? 1 : -1
    }
    let checked = { 1: 0, [-1]: 0 }
    for (let frame = 0; frame < 200; frame++) {
      const { dir } = zombieAt({ seed: 1, index: 0, frame, width: 60, size: 6 })
      assert.equal(looks(frame), dir, `frame ${frame}`)
      checked[dir] += 1
    }
    assert.ok(checked[1] > 0 && checked[-1] > 0, '左右どちらの向きも確かめた')
  })
  test('時間がたつと絵が動く', () => {
    assert.notDeepEqual(draw({ count: 5, frame: 0 }), draw({ count: 5, frame: 3 }))
  })
  test('同じ種なら同じ動き、違う種なら違う動き', () => {
    assert.deepEqual(draw({ count: 5, frame: 7, seed: 3 }), draw({ count: 5, frame: 7, seed: 3 }))
    assert.notDeepEqual(draw({ count: 5, frame: 7, seed: 3 }), draw({ count: 5, frame: 7, seed: 4 }))
  })
})

describe('sceneColumns: 帯の幅', () => {
  test('空いている幅いっぱいに使うが、72マスを超えず12マスを下回らない', () => {
    assert.deepEqual([200, 40, 3].map(sceneColumns), [72, 40, 12])
  })
})
