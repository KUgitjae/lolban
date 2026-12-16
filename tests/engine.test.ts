import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, aggregate, blend } from '../lib/stats.ts'
import { lanes } from '../lib/config.ts'
import { recommend, smooth, rankCandidates } from '../lib/engine.ts'
test('집계, 밴 중복 제거, 스무딩, 숙련도, 사용 챔프 제외', () => {
  const d = fresh('16.1', 'KR')
  const list = Array.from({ length: 10 }, (_, i) => ({ id: 'C' + i, name: String(i), tags: [], image: { full: '' } }))
  const participants = list.map((c, i) => ({ championName: c.id, teamId: i < 5 ? 100 : 200, win: i < 5, teamPosition: lanes[i % 5], physicalDamageDealtToChampions: 10, magicDamageDealtToChampions: 5 }))
  aggregate(d, { participants, queueId: 420, gameDuration: 1600, gameVersion: '16.1.2', teams: [{ bans: [{ championId: 1 }, { championId: 1 }] }] }, { 1: 'X' })
  assert.equal(d.bans.X, 1)
  assert.equal(d.pairs['C0:0-C5:0'].w, 1)
  assert.equal(blend(d, d, .5).games, 1.5)
  assert.ok(smooth({ n: 10, w: 9 }) < smooth({ n: 1000, w: 560 }))
  const p = [{ name: 'A', pools: { 'C0:0': 1, 'C1:0': 5 } }]
  assert.equal(recommend(list, d, {}, [], [], [], p, [], false)[0].id, 'C1')
  assert.equal(recommend(list, d, {}, ['C1'], [], [], [], p, true)[0].id, 'C0')
})

test('3픽 후 밴은 상대 빈 자리, 픽은 우리 빈 자리만 평가하고 라인 변경을 반영',()=>{
  const data = fresh('16.1','KR')
  const list = 'Garen Vi Ahri Jinx Leona Ornn LeeSin Vex Ashe Lulu Lux'.split(' ').map(id=>({id,name:id,tags:[],image:{full:''}}))
  const ours = [{id:'Garen',role:-1},{id:'Vi',role:1},{id:'Jinx',role:3}]
  const theirs = [{id:'Ornn',role:0},{id:'Ahri',role:-1},{id:'Leona',role:4}]
  const ranked = (ban:boolean,focus=-1)=>rankCandidates(list,data,{},[],ours,theirs,[],[],ban,focus)
  const lanes = (ban:boolean)=>[...new Set(ranked(ban).map(x=>x.r))].sort()
  assert.deepEqual(lanes(false),[2,4])
  assert.deepEqual(lanes(true),[1,3])
  assert.deepEqual(ranked(true,2),[])
  assert.deepEqual(ranked(false,0),[])
  assert.ok(ranked(false).every(x=>![...ours,...theirs].some(p=>p.id===x.id)))
  theirs[1].role=1
  assert.deepEqual(lanes(true),[2,3])
  assert.deepEqual(lanes(false),[2,4])
})

test('주 라인이 닫힌 챔피언의 희귀 포지션을 제외하고 검증된 다중 포지션은 유지',()=>{
  const data = fresh('16.1','KR')
  const stat = (n:number)=>({n,w:n/2,ap:0,ad:0,early:{n:0,w:0},late:{n:0,w:0}})
  data.base['Lux:2']=stat(1000)
  data.base['Lux:4']=stat(35)
  const list = [{id:'Lux',name:'Lux',tags:[],image:{full:''}}]
  const run = ()=>rankCandidates(list,data,{},[],[{id:'Ahri',role:2}],[],[],[],false)
  assert.deepEqual(run(),[])
  data.base['Lux:4']=stat(300)
  assert.deepEqual(run().map(x=>x.r),[4])
})
