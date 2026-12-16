import test from 'node:test'
import assert from 'node:assert/strict'
import { openTargets, replies, laneOptions } from '../lib/counter.ts'
import { recommend, rankCandidates } from '../lib/engine.ts'
import { fresh } from '../lib/stats.ts'

const list = ['Ahri','Vex','Lissandra','Orianna','Taliyah','Annie'].map(id => ({ id,name:id,image:{full:''},tags:[] }))
const opponent = {id:'Ahri',role:2}
const lane = (n:number) => {
  const data = fresh('16.2','KR')
  data.pairs['Orianna:2-Ahri:2'] = {n,w:Math.floor(n*.7)}
  const ranked = recommend(list,data,{},['Ahri','Vex'],[],[opponent],[],[],false,2,undefined,list.length)
  return replies(ranked,list[0],list)
}

test('이미 채운 라인과 미확정 포지션은 제외하고 최근 선픽부터 대응',()=>{
  const bottom = {id:'Jinx',role:3}
  assert.deepEqual(openTargets([opponent,bottom,{id:'Unknown',role:-1}],[]),[bottom,opponent])
  assert.deepEqual(openTargets([opponent,bottom],[{id:'Ashe',role:3}]),[opponent])
})
test('30전부터 직접 상성 우선, 표본 부족 시 스킬 대응과 사용 불가 챔피언 제외',()=>{
  const small = lane(29)
  assert.equal(small.length,3)
  assert.ok(small[0].tactic)
  assert.ok(small.every(c=>!c.duel && !['Ahri','Vex'].includes(c.id)))
  const enough = lane(30)
  assert.equal(enough[0].id,'Orianna')
  assert.equal(enough[0].duel?.n,30)
  assert.ok(enough[0].reason.includes('보정'))
})

test('빈 라인별 후보는 다중 포지션을 유지하고 확정 라인과 밴픽은 제외',()=>{
  const roster = [...list,...['Lux','Jinx','Ashe','Leona','Nautilus'].map(id=>({...list[0],id,name:id}))]
  const data = fresh('16.2','KR')
  const ranked = rankCandidates(roster,data,{},['Jinx','Ahri','Annie'],[{id:'Jinx',role:3}],[opponent],[],[],false)
  const options = laneOptions(ranked,[opponent],roster)
  assert.deepEqual(options[3],[])
  assert.equal(options[2].length,3)
  assert.ok(options[2][0].tactic)
  assert.deepEqual(ranked.filter(x=>x.id==='Lux').map(x=>x.r).sort(),[2,4])
  assert.ok(!options.flat().some(x=>['Jinx','Ahri','Annie'].includes(x.id)))
})
