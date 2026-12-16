import test from 'node:test'
import assert from 'node:assert/strict'
import { POST } from '../app/api/scout/route.ts'
test('서버 설정과 포지션 필터, 경기 중복 조회 차단', async t => {
  const request = () => new Request('http://localhost/api/scout', { method: 'POST', body: JSON.stringify({ ids: ['테스트#KR1', '라인전#KR1'], role: 2 }) })
  process.env.ENABLE_SCOUT = 'false'
  assert.equal((await POST(request())).status, 503)
  process.env.ENABLE_SCOUT = 'true'
  process.env.RIOT_API_KEY = 'mock'
  let n = 0
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (url.includes('by-riot-id')) return Response.json({ puuid: 'P' })
    if (url.includes('by-puuid')) return Response.json(['KR_1'])
    n++
    return Response.json({ info: { gameDuration: 1800, participants: [{ puuid: 'P', teamPosition: 'MIDDLE', championName: 'Ahri', totalMinionsKilled: 180, neutralMinionsKilled: 0 }] } })
  })
  const { rows } = await (await POST(request())).json()
  assert.equal(n, 1)
  assert.equal(rows[0][0].cs, 6)
})
