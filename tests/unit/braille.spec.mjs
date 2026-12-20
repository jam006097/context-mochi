// 点字の1マスにまとめる仕様（node --test tests/unit/*.spec.mjs）
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_COLOR, toCells, packCells, toRaster } from '../../hooks/braille.js'

const RED = 0xff0000
const BLUE = 0x0000ff
const BLANK = [' ', DEFAULT_COLOR, DEFAULT_COLOR]

// 点字の点の番号: 左列が上から 0x01 0x02 0x04 0x40、右列が 0x08 0x10 0x20 0x80
const dots = (cell) => cell[0].codePointAt(0) - 0x2800
const emptyGrid = (height, width) => Array.from({ length: height }, () => Array(width).fill(null))

describe('toCells: 横2×縦4ドットを1文字(点字)にまとめる', () => {
  test('2×4ドットが1マスになる(幅は半分、高さは4分の1)', () => {
    const cells = toCells(emptyGrid(8, 6))
    assert.equal(cells.length, 2)
    assert.ok(cells.every((row) => row.length === 3))
  })
  test('色のあるドットが点になり、その色で塗る(背景は端末のまま)', () => {
    const cells = toCells([[RED, null], [null, null], [null, null], [null, RED]])
    assert.equal(dots(cells[0][0]), 0x01 | 0x80)
    assert.deepEqual(cells[0][0].slice(1), [RED, DEFAULT_COLOR])
  })
  test('8つの点すべての位置', () => {
    const one = (x, y) => {
      const grid = emptyGrid(4, 2)
      grid[y][x] = RED
      return dots(toCells(grid)[0][0])
    }
    assert.deepEqual([0, 1, 2, 3].map((y) => one(0, y)), [0x01, 0x02, 0x04, 0x40])
    assert.deepEqual([0, 1, 2, 3].map((y) => one(1, y)), [0x08, 0x10, 0x20, 0x80])
  })
  test('1マスに1色しか使えないので、いちばん多い色で塗る', () => {
    const cells = toCells([[RED, BLUE], [RED, BLUE], [RED, null], [null, null]])
    assert.equal(cells[0][0][1], RED)
    assert.equal(dots(cells[0][0]), 0x01 | 0x02 | 0x04 | 0x08 | 0x10)
  })
  test('同じ数なら先に出てきた色で塗る', () => {
    assert.equal(toCells([[BLUE, RED]])[0][0][1], BLUE)
  })
  test('unlit に挙げた色は点を打たない穴になり、色決めにも数えない', () => {
    const cells = toCells([[RED, BLUE], [RED, BLUE], [null, BLUE], [null, null]], { unlit: [BLUE] })
    assert.equal(dots(cells[0][0]), 0x01 | 0x02)
    assert.equal(cells[0][0][1], RED)
  })
  test('何もないマスは空白', () => {
    assert.deepEqual(toCells([[null, null]]), [[BLANK]])
  })
  test('はみ出した端(幅が奇数、高さが4の倍数でない)も描ける', () => {
    const cells = toCells([[RED, null, BLUE]])
    assert.equal(cells[0].length, 2)
    assert.equal(cells[0][1][1], BLUE)
  })
  test('ドットがなければマスもない', () => {
    assert.deepEqual(toCells([]), [])
  })
})

describe('packCells: Rasterが受け取る形(1マス3つのuint32をbase64)にする', () => {
  // 期待値はNode標準のBufferで読み戻して確かめる（自前のbase64に頼らない）
  const decode = (b64) => [...new Uint32Array(new Uint8Array(Buffer.from(b64, 'base64')).buffer)]
  test('文字コード・文字色・背景色の順に並ぶ', () => {
    const packed = packCells([[['⣿', 0x112233, DEFAULT_COLOR], BLANK]])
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

describe('toRaster: Raster要素に渡す大きさと中身', () => {
  test('幅と高さはマスの数、中身は packCells したもの', () => {
    const cells = [[BLANK, BLANK, BLANK], [BLANK, BLANK, BLANK]]
    assert.deepEqual(toRaster(cells), { columns: 3, rows: 2, cells: packCells(cells) })
  })
  test('何もなければ0×0', () => {
    assert.deepEqual(toRaster([]), { columns: 0, rows: 0, cells: '' })
  })
})
