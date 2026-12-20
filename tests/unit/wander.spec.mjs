// もちの歩き方の仕様（node --test tests/unit/*.spec.mjs）
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { random, creatureAt, creatureX } from '../../hooks/wander.js'

const WIDTH = 60
const SIZE = 6
const ROOM = WIDTH - SIZE
const STEP_EVERY = 3 // 何フレームに1歩か

const where = (seed, index, frame, width = WIDTH, size = SIZE) => ({ seed, index, frame, width, size })
const walk = (seed, index, frames, width = WIDTH, size = SIZE) =>
  Array.from({ length: frames }, (_, frame) => creatureAt(where(seed, index, frame, width, size)))
const path = (...args) => walk(...args).map((s) => s.x)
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

// 足を止めずに(1歩ごとにSTEP_EVERYフレームで)同じ向きに続いたいちばん長い歩数
function longestNonStop(xs) {
  let best = 0
  let run = 0
  let dir = 0
  let lastMove = -Infinity
  for (let k = 1; k < xs.length; k++) {
    const d = Math.sign(xs[k] - xs[k - 1])
    if (d === 0) continue
    run = d === dir && k - lastMove === STEP_EVERY ? run + 1 : 1
    dir = d
    lastMove = k
    best = Math.max(best, run)
  }
  return best
}

// いちばん長く止まっていたフレーム数
function longestStill(xs) {
  let still = 0
  let longest = 0
  for (let k = 1; k < xs.length; k++) {
    still = xs[k] === xs[k - 1] ? still + 1 : 0
    longest = Math.max(longest, still)
  }
  return longest
}

const crowd = (frames) => Array.from({ length: 12 }, (_, i) => path(7, i, frames))
const manyLegs = () => crowd(1500).map(legs).flat()

describe('random: 種と鍵から決まる乱数', () => {
  test('同じ種と鍵からは同じ0以上1未満の数、種が違えば違う数', () => {
    const a = random(42, 7)
    assert.equal(a, random(42, 7))
    assert.ok(a >= 0 && a < 1)
    assert.notEqual(a, random(43, 7))
  })
})

describe('creatureAt: もちのいる位置', () => {
  test('帯の外には出ない', () => {
    for (let i = 0; i < 12; i++) {
      for (const x of path(5, i, 600, 40, 6)) assert.ok(x >= 0 && x <= 34, `x=${x}`)
    }
  })
  test('帯がもちより狭ければ、左端から動かない', () => {
    assert.ok(path(5, 0, 100, 4, 6).every((x) => x === 0))
  })
  test('1回に1ドットずつ、3フレームに1回までしか動かない(ゆっくり歩く)', () => {
    const d = moves(path(1, 0, 600))
    assert.ok(d.every((s) => Math.abs(s) <= 1))
    for (let k = STEP_EVERY - 1; k < d.length; k++) {
      const steps = d.slice(k - STEP_EVERY + 1, k + 1).filter((s) => s !== 0).length
      assert.ok(steps <= 1, `frame ${k}`)
    }
  })
  test('跳ねた(moved)のは、ちょうど位置が変わったフレームだけ', () => {
    const states = walk(3, 1, 400)
    for (let f = 1; f < states.length; f++) {
      assert.equal(states[f].moved, states[f].x !== states[f - 1].x, `frame ${f}`)
    }
  })
  test('進んでいる方向を向いている(1 = 右、-1 = 左)', () => {
    const states = walk(2, 0, 400)
    for (let f = 1; f < states.length; f++) {
      const d = states[f].x - states[f - 1].x
      if (d !== 0) assert.equal(states[f].dir, Math.sign(d), `frame ${f}`)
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
    const runs = crowd(1500).map(longestNonStop)
    assert.ok(runs.some((r) => r >= 8), JSON.stringify(runs))
  })
  test('ときどき長く(12フレーム=2.4秒以上)立ち止まる', () => {
    const longest = longestStill(path(1, 0, 600))
    assert.ok(longest >= 12, `longest=${longest}`)
  })
  test('もちごとに歩き方が違う', () => {
    assert.notDeepEqual(path(1, 0, 100), path(1, 1, 100))
  })
  test('同じ種なら同じ歩き方、違う種なら違う歩き方', () => {
    assert.deepEqual(path(9, 3, 80), path(9, 3, 80))
    assert.notDeepEqual(path(9, 3, 80), path(10, 3, 80))
  })
  test('前のフレームを聞き直しても同じ答えが返る', () => {
    const later = creatureAt(where(4, 2, 300))
    const early = creatureAt(where(4, 2, 10))
    assert.deepEqual(creatureAt(where(4, 2, 10)), early)
    assert.deepEqual(creatureAt(where(4, 2, 300)), later)
  })
  test('たくさん覚えたあとでも同じ答えが返る', () => {
    const first = creatureAt(where(8, 0, 50))
    for (let i = 0; i < 600; i++) creatureAt(where(8, i, 1))
    assert.deepEqual(creatureAt(where(8, 0, 50)), first)
  })
})

describe('creatureX: 位置だけ欲しいとき', () => {
  test('creatureAt の x と同じ', () => {
    for (let f = 0; f < 50; f++) assert.equal(creatureX(where(6, 1, f)), creatureAt(where(6, 1, f)).x)
  })
})
