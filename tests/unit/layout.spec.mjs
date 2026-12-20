// 帯の幅の計算の仕様（node --test tests/unit/*.spec.mjs）
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { columns, hordeSpace } from '../../hooks/layout.js'

describe('columns: 端末で何マス使うか', () => {
  test('ふつうの文字は1マス', () => {
    assert.equal(columns('50% 200k/400k'), 13)
  })
  test('絵文字は2マス', () => {
    assert.equal(columns('🍡🍡'), 4)
    assert.equal(columns('a🍡'), 3)
  })
  test('空なら0マス', () => {
    assert.equal(columns(''), 0)
  })
})

describe('hordeSpace: もちに使える幅', () => {
  test('画面の幅から、ラベルとすき間(4マス)を引いた残り', () => {
    assert.equal(hordeSpace({ viewportColumns: 100, label: '50% 200k/400k' }), 100 - 13 - 4)
  })
  test('画面の幅がわからなければ80マスとみなす', () => {
    assert.equal(hordeSpace({ label: '1% 1k/1M' }), 80 - 8 - 4)
  })
})
