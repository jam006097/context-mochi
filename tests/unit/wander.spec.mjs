// ゾンビの歩き方の仕様（node --test tests/unit/*.spec.mjs）
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { random, creatureX, facing } from '../../hooks/wander.js'

const WIDTH = 60
const SIZE = 6
const ROOM = WIDTH - SIZE
const path = (seed, i, frames, width = WIDTH, size = SIZE) =>
  Array.from({ length: frames }, (_, f) => creatureX({ seed, index: i, frame: f, width, size }))
const moves = (xs) => xs.slice(1).map((x, k) => x - xs[k])

// 「区間」= 同じ向きに続けて歩いた歩数。壁で終わった区間は壁に止められたもの。
function legs(xs) {
  const out = []
  let dir = 0
  let length = 0
  for (let k = 1; k < xs.length; k++) {
    const d = Math.sign(xs[k] - xs[k - 1])
    if (d === 0) continue
    if (d !== dir && dir !== 0) {
      out.push({ length, atWall: xs[k - 1] === 0 || xs[k - 1] === ROOM })
      length = 0
    }
    dir = d
    length += 1
  }
  return out.slice(1) // 最初の区間はフレーム0より前から始まっているかもしれないので除く
}

const manyLegs = () => Array.from({ length: 12 }, (_, i) => legs(path(7, i, 1500))).flat()

test('random: 同じ種と鍵からは同じ0以上1未満の数、種が違えば違う数', () => {
  const a = random(42, 7)
  assert.equal(a, random(42, 7))
  assert.ok(a >= 0 && a < 1)
  assert.notEqual(a, random(43, 7))
})

describe('creatureX: ゾンビのいる位置', () => {
  test('帯の外には出ない', () => {
    for (let i = 0; i < 12; i++) {
      for (const x of path(5, i, 600, 40, 6)) assert.ok(x >= 0 && x <= 34, `x=${x}`)
    }
  })

  test('1回に1マスずつ、3フレームに1回までしか動かない(ゆっくり歩く)', () => {
    const d = moves(path(1, 0, 600))
    assert.ok(d.every((s) => Math.abs(s) <= 1))
    for (let k = 2; k < d.length; k++) {
      const steps = [d[k], d[k - 1], d[k - 2]].filter((s) => s !== 0).length
      assert.ok(steps <= 1, `frame ${k}`)
    }
  })

  test('たいていは3〜4歩進んでから向きを変える', () => {
    const all = manyLegs()
    const usual = all.filter((l) => l.length === 3 || l.length === 4)
    assert.ok(usual.length / all.length >= 0.5, `${usual.length}/${all.length}`)
  })

  test('壁にぶつからない限り、1〜2歩で向きを変えない', () => {
    for (const l of manyLegs()) assert.ok(l.length >= 3 || l.atWall, JSON.stringify(l))
  })

  test('ときどき立ち止まらずに8歩以上歩き続ける', () => {
    // 1歩ごとに2フレーム休む足取りのまま、同じ向きに続いた歩数
    const nonStop = (xs) => {
      let best = 0
      let run = 0
      let dir = 0
      let lastMove = -9
      for (let k = 1; k < xs.length; k++) {
        const d = Math.sign(xs[k] - xs[k - 1])
        if (d === 0) continue
        run = d === dir && k - lastMove === 3 ? run + 1 : 1
        dir = d
        lastMove = k
        best = Math.max(best, run)
      }
      return best
    }
    const runs = Array.from({ length: 12 }, (_, i) => nonStop(path(7, i, 1500)))
    assert.ok(runs.some((r) => r >= 8), JSON.stringify(runs))
  })

  test('ときどき長く(12フレーム=2.4秒以上)立ち止まる', () => {
    const xs = path(1, 0, 600)
    let still = 0
    let longest = 0
    for (let k = 1; k < xs.length; k++) {
      still = xs[k] === xs[k - 1] ? still + 1 : 0
      longest = Math.max(longest, still)
    }
    assert.ok(longest >= 12, `longest=${longest}`)
  })

  test('ゾンビごとに歩き方が違う', () => {
    assert.notDeepEqual(path(1, 0, 100), path(1, 1, 100))
  })

  test('同じ種なら同じ歩き方、違う種なら違う歩き方', () => {
    assert.deepEqual(path(9, 3, 80), path(9, 3, 80))
    assert.notDeepEqual(path(9, 3, 80), path(10, 3, 80))
  })

  test('前のフレームを聞き直しても同じ答えが返る', () => {
    const later = creatureX({ seed: 4, index: 2, frame: 300, width: WIDTH, size: SIZE })
    const early = creatureX({ seed: 4, index: 2, frame: 10, width: WIDTH, size: SIZE })
    assert.equal(creatureX({ seed: 4, index: 2, frame: 10, width: WIDTH, size: SIZE }), early)
    assert.equal(creatureX({ seed: 4, index: 2, frame: 300, width: WIDTH, size: SIZE }), later)
  })
})

test('facing: 進んでいる方向を向いている', () => {
  const xs = path(2, 0, 400)
  for (let f = 1; f < 400; f++) {
    const dir = facing({ seed: 2, index: 0, frame: f, width: WIDTH, size: SIZE })
    if (xs[f] > xs[f - 1]) assert.equal(dir, 1)
    if (xs[f] < xs[f - 1]) assert.equal(dir, -1)
  }
})
