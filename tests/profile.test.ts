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
