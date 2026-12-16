import test from 'node:test'
import assert from 'node:assert/strict'
import { infer } from '../lib/tactics.ts'
import { recommend } from '../lib/engine.ts'
import { fresh } from '../lib/stats.ts'
import { suggestions } from '../lib/suggestions.ts'

const data = fresh('16.1','test')
const pick = (id: string) => ({id,role:-1})
test('선픽한 유연한 챔피언은 후속 픽에 맞춰 재배치하고 수동 지정은 유지', () => {
  const flex = pick('Lux')
  assert.deepEqual(infer([flex,pick('Leona')],data).map(p=>p.role),[2,4])
  assert.deepEqual(infer([flex,pick('Ahri')],data).map(p=>p.role),[4,2])
  assert.deepEqual(infer([{...flex,role:4},pick('Leona')],data).map(p=>p.role),[4,-1])
  assert.equal(flex.role,-1)
})
test('3픽 후 밴은 상대 정글·서폿, 픽은 우리 탑·미드만 추천', () => {
  const us = ['LeeSin','Ashe','Braum'].map(pick)
  const them = ['Ornn','Ahri','Jinx'].map(pick)
  const list = ['Garen','Vi','Azir','Sivir','Leona'].map(id=>({id,name:id,tags:[],image:{full:''}}))
  const result = (ban:boolean,focus=-1) => recommend(list,data,{},[],us,them,[],[],ban,focus).map(x=>x.r).sort()
  assert.deepEqual(result(true),[1,4])
  assert.deepEqual(result(false),[0,2])
  assert.deepEqual(result(true,4),[4])
})
test('태그 없이 동명이인·부분 일치·초성·오타 검색 및 중복 제거', () => {
  const find = (q:string) => suggestions(q,['Jensen#KR1','전설#abc'],['jensen#kr1'],['Jensen Huang#123','JENSEN#NVD']).map(x=>x.id)
  assert.deepEqual(find('jensen'),['Jensen#KR1','JENSEN#NVD','Jensen Huang#123'])
  assert.deepEqual(find('ㅈㅅ'),['전설#abc'])
  assert.equal(find('jensan').length,3)
  assert.deepEqual(find('KR1'),[])
})
