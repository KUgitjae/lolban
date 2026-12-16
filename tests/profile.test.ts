import test from 'node:test'
import assert from 'node:assert/strict'
import { POST } from '../app/api/profile/route.ts'

test('KR 계정 조회는 이름과 태그를 인코딩하고 공개 프로필만 반환한다', async t => {
  const request = (id: string) => new Request('http://localhost/api/profile', {method:'POST',body:JSON.stringify({id})})
  process.env.ENABLE_SCOUT='false'
  assert.equal((await POST(request('test#KR1'))).status,503)
  process.env.ENABLE_SCOUT='true'
  process.env.RIOT_API_KEY='mock'
  assert.equal((await POST(request('bad'))).status,400)
  const urls: string[] = []
  t.mock.method(globalThis,'fetch',async (url:string) => {
    urls.push(url)
    return Response.json(urls.length === 1 ? {gameName:'Test Name',tagLine:'KR1',puuid:'private'} :
      {profileIconId:23,summonerLevel:84,puuid:'private'})
  })
  assert.deepEqual(await (await POST(request('Test Name#KR1'))).json(), {id:'Test Name#KR1',icon:23,level:84})
  assert.ok(urls[0].endsWith('/Test%20Name/KR1'))
  assert.ok(urls[1].endsWith('/by-puuid/private'))
  assert.equal((await POST(request('Test Name#KR1'))).status,429)
})

test('상세 조회는 입력한 태그로 계정을 찾고 숙련도 필드만 공개한다', async t => {
  process.env.ENABLE_SCOUT='true'
  process.env.RIOT_API_KEY='mock'
  t.mock.method(Date, 'now', () => 9000000000000)
  const calls: string[] = []
  t.mock.method(globalThis,'fetch',async (url:string) => {
    calls.push(url)
    if (url.includes('summoner/v4')) {
      await Promise.resolve()
      assert.equal(calls.length,4,'랭크와 숙련도 요청은 소환사 응답 전에 시작')
    }
    return Response.json(url.includes('by-riot-id') ? {gameName:'Jensen',tagLine:'NVD',puuid:'hidden'} :
      url.includes('champion-mastery') ? [{championId:22,championLevel:12,championPoints:202000,puuid:'hidden'}] :
      url.includes('league/v4') ? [] : {profileIconId:12,summonerLevel:87})
  })
  const response = await POST(new Request('http://localhost/api/profile', {
    method:'POST',body:JSON.stringify({id:'Jensen#NVD',details:true})
  }))
  const data = await response.json()
  assert.ok(calls[0].endsWith('/Jensen/NVD'))
  assert.ok(calls[3].endsWith('/hidden/top?count=5'))
  assert.deepEqual(data.mains,[{championId:22,championLevel:12,championPoints:202000}])
  assert.doesNotMatch(JSON.stringify(data),/hidden/)
})
