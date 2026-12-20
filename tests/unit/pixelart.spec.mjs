// もちのドット絵の仕様（node --test tests/unit/*.spec.mjs）
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { creatureAt } from '../../hooks/wander.js'
import { DOTS_ACROSS } from '../../hooks/braille.js'
import { PALETTE, KINDS, SPRITES, POSES, kindOf, bodyColor, poseFor, mirror, scene, sceneColumns, drawHorde } from '../../hooks/pixelart.js'

const EYE = PALETTE.e
const draw = ({ count, frame = 0, seed = 1, columns = 60 }) => scene({ count, frame, seed, columns })
const painted = (grid) => grid.flat().filter((c) => c !== null).length
// 点字のマスで、打たれている点の数
const litDots = (cells) =>
  cells.flat().reduce((n, [ch]) => (ch === ' ' ? n : n + (ch.codePointAt(0) - 0x2800).toString(2).replaceAll('0', '').length), 0)
const bodyColors = (grid) => new Set(grid.flat().filter((c) => c !== null && c !== EYE))
// 種1で、その種類が初めて出てくる番号
const firstOf = (kind, seed = 1) => {
  let index = 0
  while (kindOf({ seed, index }) !== kind) index++
  return index
}

describe('SPRITES: もちの絵のデータ', () => {
  test('どのポーズも同じ大きさ(高さ8ドット)で、体(k)と目(e)だけでできている', () => {
    const width = SPRITES.mochi[0][0].length
    for (const pose of SPRITES.mochi) {
      assert.equal(pose.length, 8)
      assert.ok(pose.every((row) => row.length === width))
      assert.ok(pose.every((row) => /^[.ke]+$/.test(row)))
    }
  })
  test('てっぺんはとがらない(いちばん上の行が2ドット以上の幅)', () => {
    for (const pose of SPRITES.mochi) {
      const top = pose.find((row) => row.includes('k'))
      assert.ok([...top].filter((c) => c === 'k').length >= 2, top)
    }
  })
  test('跳ねるポーズは地面から浮く(いちばん下の行が空く)', () => {
    assert.equal(SPRITES.mochi[POSES.hop].at(-1), '......')
    assert.notEqual(SPRITES.mochi[POSES.rest].at(-1), '......')
  })
  test('着地のポーズはつぶれて背が低い', () => {
    const height = (pose) => pose.filter((row) => row.includes('k')).length
    assert.ok(height(SPRITES.mochi[POSES.land]) < height(SPRITES.mochi[POSES.rest]))
  })
})

describe('poseFor: どのポーズで描くか', () => {
  test('動かなかったフレームは休みのポーズ', () => {
    assert.equal(poseFor({ moved: false, x: 3 }), POSES.rest)
  })
  test('動いたフレームは、跳ねる(偶数の位置)と着地(奇数の位置)を交互に', () => {
    assert.equal(poseFor({ moved: true, x: 4 }), POSES.hop)
    assert.equal(poseFor({ moved: true, x: 5 }), POSES.land)
  })
})

describe('mirror: 左へ歩くもちは左右反転して描く', () => {
  test('各行を左右逆にする', () => {
    assert.deepEqual(mirror(['ab.', '.cd']), ['.ba', 'dc.'])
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
  test('種が違えば、レアの出る番号も違う', () => {
    assert.notDeepEqual(kinds(3).slice(0, 200), kinds(4).slice(0, 200))
  })
})

describe('bodyColor: 体の色', () => {
  const colorsOver = (kind, index, frames = 60) => Array.from({ length: frames }, (_, frame) => bodyColor({ kind, frame, index }))
  test('ふつうのもちはずっと同じ色', () => {
    assert.deepEqual([...new Set(colorsOver('plain', 0))], [KINDS.plain.body])
  })
  test('レアはときどききらっと光る(色が変わる)', () => {
    for (const kind of ['silver', 'gold']) {
      const seen = new Set(colorsOver(kind, 3))
      assert.ok(seen.has(KINDS[kind].body) && seen.has(KINDS[kind].shine), kind)
    }
  })
  test('光っている時間は短い(4分の1未満)', () => {
    const shining = colorsOver('gold', 2, 200).filter((c) => c === KINDS.gold.shine)
    assert.ok(shining.length > 0 && shining.length < 50, String(shining.length))
  })
  test('レア同士は光るタイミングがずれる(いっせいに光らない)', () => {
    assert.notDeepEqual(colorsOver('gold', 1, 16), colorsOver('gold', 2, 16))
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

describe('scene: もちがうろつく帯のドット', () => {
  test('高さ8ドット、指定した幅で描く', () => {
    const grid = draw({ count: 3, columns: 50 })
    assert.equal(grid.length, 8)
    assert.ok(grid.every((row) => row.length === 50))
  })
  test('もちが0匹なら何も描かない', () => {
    assert.equal(painted(draw({ count: 0 })), 0)
  })
  test('もちが増えるほど帯が埋まる', () => {
    assert.ok(painted(draw({ count: 8 })) > painted(draw({ count: 1 })))
  })
  test('帯がもちより狭くても、はみ出さずに描ける', () => {
    const grid = draw({ count: 2, columns: 4 })
    assert.ok(grid.every((row) => row.length === 4))
    assert.ok(painted(grid) > 0)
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
    const facingOf = (grid) => {
      const columnsWhere = (pred) => grid[0].map((_, x) => x).filter((x) => grid.some((row) => pred(row[x])))
      const body = columnsWhere((c) => c !== null)
      const eyes = columnsWhere((c) => c === EYE)
      const eyeCenter = eyes.reduce((a, b) => a + b, 0) / eyes.length
      return eyeCenter > (body[0] + body.at(-1)) / 2 ? 1 : -1
    }
    const checked = { 1: 0, [-1]: 0 }
    for (let frame = 0; frame < 200; frame++) {
      const { dir } = creatureAt({ seed: 1, index: 0, frame, width: 60, size: 6 })
      assert.equal(facingOf(draw({ count: 1, frame })), dir, `frame ${frame}`)
      checked[dir] += 1
    }
    assert.ok(checked[1] > 0 && checked[-1] > 0, '左右どちらの向きも確かめた')
  })
  test('動いたフレームは跳ねる・着地のポーズ、止まっているフレームは休みのポーズで描く', () => {
    const rowsUsed = (rows) => rows.map((row) => [...row].some((c) => c !== null && c !== '.'))
    const seen = new Set()
    for (let frame = 0; frame < 100; frame++) {
      const { x, moved } = creatureAt({ seed: 1, index: 0, frame, width: 60, size: 6 })
      const pose = poseFor({ moved, x })
      assert.deepEqual(rowsUsed(draw({ count: 1, frame })), rowsUsed(SPRITES.mochi[pose]), `frame ${frame}`)
      seen.add(pose)
    }
    assert.equal(seen.size, 3, '3つのポーズすべてを確かめた')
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
    const grid = draw({ count: firstOf('gold') + 1, columns: 144 })
    const gold = [KINDS.gold.body, KINDS.gold.shine]
    assert.ok(grid.flat().some((c) => gold.includes(c)))
  })
  test('レアがいなければ、体はふつうの色だけ', () => {
    const plainOnly = Math.min(firstOf('gold'), firstOf('silver'))
    assert.deepEqual([...bodyColors(draw({ count: plainOnly }))], [KINDS.plain.body])
  })
})

describe('drawHorde: 端末に出すマス', () => {
  test('指定したマス数の幅で、高さは2行', () => {
    const cells = drawHorde({ count: 3, frame: 0, seed: 1, columns: 40 })
    assert.equal(cells.length, 2)
    assert.ok(cells.every((row) => row.length === 40))
  })
  test('目のドットは点を打たない(穴にしてくぼみで目に見せる)', () => {
    const columns = 20
    const grid = scene({ count: 1, frame: 0, seed: 1, columns: columns * DOTS_ACROSS })
    const eyes = grid.flat().filter((c) => c === EYE).length
    assert.ok(eyes > 0)
    assert.equal(litDots(drawHorde({ count: 1, frame: 0, seed: 1, columns })), painted(grid) - eyes)
  })
  test('色は体の色だけ(目の色では塗らない)', () => {
    const cells = drawHorde({ count: 1, frame: 0, seed: 1, columns: 20 })
    const used = new Set(cells.flat().filter(([ch]) => ch !== ' ').map(([, fg]) => fg))
    assert.deepEqual([...used], [KINDS.plain.body])
  })
})

describe('sceneColumns: 帯の幅', () => {
  test('空いている幅いっぱいに使うが、72マスを超えず12マスを下回らない', () => {
    assert.deepEqual([200, 40, 3].map(sceneColumns), [72, 40, 12])
  })
})

describe('大きさ: プロンプトの邪魔にならない小ささ', () => {
  test('1匹は2行×3マスに収まる', () => {
    const [rows, width] = [SPRITES.mochi[0].length, SPRITES.mochi[0][0].length]
    assert.equal(rows / 4, 2)
    assert.equal(width / DOTS_ACROSS, 3)
  })
  test('ドットの帯は1マスに横2ドット入る', () => {
    assert.equal(DOTS_ACROSS, 2)
  })
})
