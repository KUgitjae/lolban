import test from 'node:test'
import assert from 'node:assert/strict'
import { currentMeta, recommend } from '../lib/engine.ts'
import { fresh } from '../lib/stats.ts'

const now = Date.now()
const data = { ...fresh('16.1', 'test'), games: 300, collectedAt: now, currentOnly: true }
test('현 패치 300경기, 48시간 이내, 이전 패치 미혼합만 허용', () => {
  assert.ok(currentMeta(data, '16.1.2', now))
  assert.ok(!currentMeta(data, '16.2.1', now))
  assert.ok(!currentMeta(data, '16.1.2', now + 48 * 3600000))
  assert.ok(!currentMeta({ ...data, games: 299 }, '16.1.2', now))
  assert.ok(!currentMeta({ ...data, currentOnly: false }, '16.1.2', now))
})
test('밴율과 라인별 승률·픽률을 반영하고 소표본은 등급 제외', () => {
  const champs = ['Jinx', 'Ashe', 'Sivir'].map(id => ({id, name:id, image:{full:''}, tags:[]}))
  const stat = { n:120, w:70, ad:1, ap:0, early:{n:0,w:0}, late:{n:0,w:0} }
  const sample = {...data, base:{'Jinx:3':stat, 'Ashe:3':stat, 'Sivir:3':{...stat,n:29,w:29}}, bans:{Ashe:110}}
  const ranked = recommend(champs, sample, {}, [], [], [], [], [], true)
  assert.equal(ranked[0].id, 'Ashe')
  assert.equal(ranked[0].tier, 'S')
  assert.equal(ranked.find(x=>x.id==='Sivir')?.tier, '')
  assert.equal(recommend(champs, sample, {}, ['Ashe'], [], [], [], [], false)[0].id, 'Jinx')
})
