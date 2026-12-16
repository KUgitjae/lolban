import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, order, move, valid, team } from '../lib/draft.ts'
test('드래프트 전 과정 및 복원', () => {
  for (const mode of [0, 1]) for (const n of [3, 5]) for (const red of [true, false]) {
    let d = { ...initial, mode, n, red }
    assert.equal(order(d)[0], red ? 'r' : 'b')
    for (let i = 0; i < 2 * n + 10; i++)d = move(d, String(i))
    assert.equal(team(d, 'R').length, 5)
    assert.equal(team(d, 'b').length, n)
    assert.equal(move(d, 'other'), d)
    d = move(d, '')
    assert.equal(move(d, '0'), d)
    assert.ok(valid(JSON.parse(JSON.stringify(d))))
  }
  assert.equal(order({ ...initial, mode: 2, custom: 'xx' }), '')
})
