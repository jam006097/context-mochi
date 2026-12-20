// ターミナル用ドット絵の仕様（node --test tests/unit/*.spec.mjs）
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { creatureAt } from '../../hooks/wander.js'
import { DEFAULT_COLOR, PALETTE, SPRITES, KINDS, kindOf, bodyColor, mirror, toCells, packCells, scene, sceneColumns, DOTS_ACROSS } from '../../hooks/pixelart.js'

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
  test('目は点を打たずに穴にする(1マス1色なので、くぼみで目に見せる)', () => {
    const k = KINDS.plain.body
    const cells = toCells([[k, k], [k, PALETTE.e], [k, k], [null, null]])
    assert.equal(cells[0][0][1], k)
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

describe('mirror: 左へ歩くもちは左右反転して描く', () => {
  test('各行を左右逆にする', () => {
    assert.deepEqual(mirror(['ab.', '.cd']), ['.ba', 'dc.'])
  })
})

describe('SPRITES: もちもちの絵のデータ', () => {
  test('どのポーズも同じ大きさ(高さ8ドット)で、体(k)と目(e)だけでできている', () => {
    const size = [SPRITES.mochi[0].length, SPRITES.mochi[0][0].length]
    for (const pose of SPRITES.mochi) {
      assert.equal(pose.length, 8)
      assert.ok(pose.every((row) => row.length === size[1]))
      assert.ok(pose.every((row) => /^[.ke]+$/.test(row)))
    }
  })
  test('てっぺんはとがらない(いちばん上の行が2ドット以上の幅)', () => {
    for (const pose of SPRITES.mochi) {
      const top = pose.find((row) => row.includes('k'))
      assert.ok(top.split('').filter((c) => c === 'k').length >= 2, top)
    }
  })
  test('跳ねるポーズは地面から浮く(いちばん下の行が空く)', () => {
    assert.equal(SPRITES.mochi[1].at(-1), '......')
    assert.notEqual(SPRITES.mochi[0].at(-1), '......')
  })
})

describe('kindOf: たまにレアな銀もち・金もちが混ざる', () => {
  const kinds = (seed) => Array.from({ length: 4000 }, (_, index) => kindOf({ seed, index }))
  const share = (list, kind) => list.filter((k) => k === kind).length / list.length
  test('ほとんどはふつうのもち、銀は5〜11%、金は1〜5%', () => {
    const list = kinds(7)
    assert.ok(share(list, 'silver') >= 0.05 && share(list, 'silver') <= 0.11, `silver ${share(list, 'silver')}`)
    assert.ok(share(list, 'gold') >= 0.01 && share(list, 'gold') <= 0.05, `gold ${share(list, 'gold')}`)
    assert.ok(share(list, 'plain') >= 0.84)
  })
  test('1匹目はいつもふつう(最初からレアだとありがたみがない)', () => {
    for (let seed = 1; seed < 50; seed++) assert.equal(kindOf({ seed, index: 0 }), 'plain')
  })
  test('同じ種・同じ番号なら同じ種類(途中で変わらない)', () => {
    assert.deepEqual(kinds(3).slice(0, 50), kinds(3).slice(0, 50))
  })
})

describe('bodyColor: 体の色', () => {
  const colors = (kind, index) => new Set(Array.from({ length: 60 }, (_, frame) => bodyColor({ kind, frame, index })))
  test('ふつうのもちはずっと同じ色', () => {
    assert.deepEqual([...colors('plain', 0)], [KINDS.plain.body])
  })
  test('レアはときどききらっと光る(色が変わる)', () => {
    for (const kind of ['silver', 'gold']) {
      const seen = colors(kind, 3)
      assert.ok(seen.has(KINDS[kind].body) && seen.has(KINDS[kind].shine), kind)
    }
  })
  test('光っている時間は短い(4分の1未満)', () => {
    const shining = Array.from({ length: 200 }, (_, frame) => bodyColor({ kind: 'gold', frame, index: 2 })).filter((c) => c === KINDS.gold.shine)
    assert.ok(shining.length > 0 && shining.length < 50, String(shining.length))
  })
  test('ふつうのもちは水色(明るくて、青がいちばん強い)', () => {
    const c = KINDS.plain.body
    const [r, g, b] = [c >> 16, (c >> 8) & 255, c & 255]
    assert.ok(b > g && g > r && r >= 0x60, c.toString(16))
  })
  test('種類ごとに色が違う', () => {
    const bodies = ['plain', 'silver', 'gold'].map((k) => KINDS[k].body)
    assert.equal(new Set(bodies).size, 3)
  })
})

const draw = ({ count, frame = 0, seed = 1, columns = 60 }) => scene({ count, frame, seed, columns })
const painted = (grid) => grid.flat().filter((c) => c !== null).length

describe('scene: もちがうろつく帯のドット', () => {
  test('高さ8ドット、指定した幅で描く', () => {
    const grid = draw({ count: 3, columns: 50 })
    assert.equal(grid.length, 8)
    assert.ok(grid.every((row) => row.length === 50))
  })
  test('もちが0体なら何も描かない', () => {
    assert.equal(painted(draw({ count: 0 })), 0)
  })
  test('もちが増えるほど帯が埋まる', () => {
    assert.ok(painted(draw({ count: 8 })) > painted(draw({ count: 1 })))
  })
  test('新しいもちが加わっても、いたもちの見た目は変わらない(新入りは後ろに描く)', () => {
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
  test('進む向きに顔(目)を向けている', () => {
    const looks = (frame) => {
      const grid = draw({ count: 1, frame })
      const cols = (pred) => grid[0].map((_, x) => x).filter((x) => grid.some((row) => pred(row[x])))
      const body = cols((c) => c !== null)
      const eyes = cols((c) => c === PALETTE.e)
      const eye = eyes.reduce((a, b) => a + b, 0) / eyes.length
      return eye > (body[0] + body.at(-1)) / 2 ? 1 : -1
    }
    let checked = { 1: 0, [-1]: 0 }
    for (let frame = 0; frame < 200; frame++) {
      const { dir } = creatureAt({ seed: 1, index: 0, frame, width: 60, size: 6 })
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

describe('scene: レアの色', () => {
  test('金もちがいれば、金色(か光った色)のドットがある', () => {
    let index = 0
    while (kindOf({ seed: 1, index }) !== 'gold') index++
    const grid = draw({ count: index + 1, frame: 0, columns: 144 })
    const gold = [KINDS.gold.body, KINDS.gold.shine]
    assert.ok(grid.flat().some((c) => gold.includes(c)))
  })
  test('レアがいなければ、体はふつうの色だけ', () => {
    let count = 1
    while (kindOf({ seed: 1, index: count }) === 'plain') count++
    const body = new Set(draw({ count, frame: 0 }).flat().filter((c) => c !== null && c !== PALETTE.e))
    assert.deepEqual([...body], [KINDS.plain.body])
  })
})

describe('sceneColumns: 帯の幅', () => {
  test('空いている幅いっぱいに使うが、72マスを超えず12マスを下回らない', () => {
    assert.deepEqual([200, 40, 3].map(sceneColumns), [72, 40, 12])
  })
})

describe('大きさ: プロンプトの邪魔にならない小ささ', () => {
  test('1匹は2行×3マスに収まる', () => {
    const cells = toCells(SPRITES.mochi[0])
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
