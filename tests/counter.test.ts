import test from 'node:test'
import assert from 'node:assert/strict'
import { openTargets, replies } from '../lib/counter.ts'
import { recommend } from '../lib/engine.ts'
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
