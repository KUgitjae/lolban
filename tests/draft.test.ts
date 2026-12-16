import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, nextGame, lockedPicks, order, move, valid, team, assignLane, swapColors } from '../lib/draft.ts'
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

test('라인 이동은 추정 라인 기준으로 교환하고 픽 순서와 상대 배정을 유지', () => {
  const d = 'a b c d e f Garen Ahri Lux'.split(' ').reduce(move,initial)
  const shown = [{id:'Ahri',role:2},{id:'Lux',role:4}]
  const swapped = assignLane(d,'R',shown,'Lux',2)
  assert.deepEqual(team(swapped,'R').map(p=>p.role),[4,2])
  assert.deepEqual(swapped.history.map(p=>p.id),d.history.map(p=>p.id))
  assert.deepEqual(team(swapped,'B'),team(d,'B'))
  assert.equal(assignLane(d,'R',shown,'Garen',1),d)
  const moved = assignLane(swapped,'R',team(swapped,'R'),'Ahri',0)
  assert.deepEqual(team(moved,'R').map(p=>p.role),[0,2])
})

import { fresh } from '../lib/stats.ts'
test('피어리스는 양 팀 픽만 누적하고 밴과 진행 순서를 초기화한다',()=>{
  const data = fresh('16.1','KR')
  const start = {...initial,side:'R'}
  assert.equal(nextGame(start,data),start)
  const complete = (draft:typeof initial,prefix:string)=>[...order(draft)].reduce((d,_,i)=>move(d,prefix+i),draft)
  const first = complete(start,'A')
  const second = nextGame(first,data)
  assert.deepEqual(second.series?.[0].ours.map(p=>p.id),team(first,'R').map(p=>p.id))
  assert.deepEqual(second.history,[])
  assert.equal(lockedPicks(second).length,10)
  assert.equal(move(second,team(first,'B')[0].id),second)
  assert.equal(move(second,team(first,'r')[0].id).history.length,1)
  const third=nextGame(complete(second,'B'),data)
  assert.equal(lockedPicks(third).length,20)
  assert.ok(valid(JSON.parse(JSON.stringify(third))))
  assert.equal(move(third,team(first,'R')[0].id),third)
  assert.equal(valid({...third,history:[team(first,'R')[0]]}),false)
})
