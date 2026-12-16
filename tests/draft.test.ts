import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, order, move, valid, team, swapColors } from '../lib/draft.ts'
test('드래프트 전 과정 및 복원', () => {
  for (const mode of [0, 1]) for (const n of [3, 5]) {
    let d = { ...initial, mode, n }
    assert.equal(order(d)[0], 'b')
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

test('진영 전환 시 멤버 배정 유지, 블루 선시작 고정 및 원상 복구', () => {
  const slots = Array.from({length:10}, (_,i) => 'member' + i)
  for (const mode of [0,1,2]) {
    let draft = { ...initial, mode }
    for (let i = 0; i < 13; i++) draft = move(draft, String(i))
    const swapped = swapColors(draft, slots)
    assert.equal(swapped.draft.side, 'R')
    assert.deepEqual(swapped.slots.slice(5), slots.slice(0,5))
    assert.deepEqual(swapped.slots.slice(0,5), slots.slice(5))
    assert.equal(order(swapped.draft)[0], 'b')
    assert.deepEqual(team(swapped.draft,'B'),team(draft,'B'))
    assert.deepEqual(team(swapped.draft,'R'),team(draft,'R'))
    assert.deepEqual(swapColors(swapped.draft, swapped.slots), {draft,slots})
  }
})

test('커스텀도 블루 선시작만 허용', () => {
  assert.equal(order({...initial,mode:2,custom:'rrrrrbbbbbRRRRRBBBBB'}),'')
})
