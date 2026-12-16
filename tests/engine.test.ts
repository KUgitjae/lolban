import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, aggregate, blend } from '../lib/stats.ts'
import { lanes } from '../lib/config.ts'
import { recommend, smooth } from '../lib/engine.ts'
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
