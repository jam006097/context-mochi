// ターミナル用ドット絵の仕様（node --test tests/unit/*.spec.mjs）
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { zombieAt } from '../../hooks/wander.js'
import { DEFAULT_COLOR, PALETTE, SPRITES, mirror, toCells, packCells, scene, sceneColumns, DOTS_ACROSS } from '../../hooks/pixelart.js'

const RED = 0xff0000
const BLUE = 0x0000ff

describe('toCells: 横2×縦4ドットを1文字(点字)にまとめる', () => {
  // 点字の点の番号: 左列が上から 0x01 0x02 0x04 0x40、右列が 0x08 0x10 0x20 0x80
  const dots = (cell) => cell[0].codePointAt(0) - 0x2800
  test('2×4ドットが1マスになる(幅は半分、高さは4分の1)', () => {
    const pixels = Array.from({ length: 8 }, () => Array(6).fill(null))
    const cells = toCells(pixels)
    assert.equal(cells.length, 2)
    assert.ok(cells.every((row) => row.length === 3))
  })
  test('色のあるドットが点になる(左上と右下)', () => {
    const cells = toCells([[RED, null], [null, null], [null, null], [null, RED]])
    assert.equal(dots(cells[0][0]), 0x01 | 0x80)
    assert.deepEqual(cells[0][0].slice(1), [RED, DEFAULT_COLOR])
  })
  test('8つの点すべての位置', () => {
    const one = (x, y) => {
      const p = Array.from({ length: 4 }, () => [null, null])
      p[y][x] = RED
      return dots(toCells(p)[0][0])
    }
    assert.deepEqual([0, 1, 2, 3].map((y) => one(0, y)), [0x01, 0x02, 0x04, 0x40])
    assert.deepEqual([0, 1, 2, 3].map((y) => one(1, y)), [0x08, 0x10, 0x20, 0x80])
  })
  test('1マスに1色しか使えないので、いちばん多い色で塗る', () => {
    const cells = toCells([[RED, BLUE], [RED, BLUE], [RED, null], [null, null]])
    assert.equal(cells[0][0][1], RED)
    assert.equal(dots(cells[0][0]), 0x01 | 0x02 | 0x04 | 0x08 | 0x10)
  })
  test('赤い目は点を打たずに穴にする(頭ごと赤くならないように)', () => {
    const g = PALETTE.g
    const cells = toCells([[g, g], [g, PALETTE.r], [g, g], [null, null]])
    assert.equal(cells[0][0][1], g)
    assert.equal(dots(cells[0][0]) & 0x10, 0)
  })
  test('何もないマスは空白', () => {
    assert.deepEqual(toCells([[null, null]]), [[[' ', DEFAULT_COLOR, DEFAULT_COLOR]]])
  })
  test('はみ出した端(幅が奇数、高さが4の倍数でない)も描ける', () => {
    const cells = toCells([[RED, null, BLUE]])
    assert.equal(cells[0].length, 2)
    assert.equal(cells[0][1][1], BLUE)
  })
})

describe('packCells: Rasterが受け取る形(1マス3つのuint32をbase64)にする', () => {
  // 期待値はNode標準のBufferで読み戻して確かめる（自前のbase64に頼らない）
  const decode = (b64) => [...new Uint32Array(new Uint8Array(Buffer.from(b64, 'base64')).buffer)]
  test('文字コード・文字色・背景色の順に並ぶ', () => {
    const packed = packCells([[['⣿', 0x112233, DEFAULT_COLOR], [' ', DEFAULT_COLOR, DEFAULT_COLOR]]])
    assert.deepEqual(decode(packed), [0x28ff, 0x112233, DEFAULT_COLOR, 0x20, DEFAULT_COLOR, DEFAULT_COLOR])
  })
  test('どんな長さでも標準のbase64と同じ文字列になる', () => {
    for (let n = 1; n <= 4; n++) {
      const cells = [Array.from({ length: n }, (_, i) => ['⣿', i * 0x10101, DEFAULT_COLOR])]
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
      assert.ok(pose.every((row) => /^[.gbr]+$/.test(row)))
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

describe('大きさ: プロンプトの邪魔にならない小ささ', () => {
  test('ゾンビ1体は2行×3マスに収まる', () => {
    const cells = toCells(SPRITES.zombie[0])
    assert.equal(cells.length, 2)
    assert.equal(cells[0].length, 3)
  })
  test('帯の高さは2行', () => {
    assert.equal(toCells(draw({ count: 3, columns: 40 })).length, 2)
  })
  test('ドットの帯は1マスに横2ドット入る', () => {
    assert.equal(DOTS_ACROSS, 2)
  })
})
