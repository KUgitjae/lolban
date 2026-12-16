import test from 'node:test'
import assert from 'node:assert/strict'
import { POST } from '../app/api/trends/route.ts'
const find = (name:string) => POST(new Request('http://localhost/api/trends', {method:'POST',body:JSON.stringify({name})}))

test('Riot 설정 없이 외부 검색 호출 및 오류 응답 없음', async t => {
  process.env.ENABLE_SCOUT = 'false'
  const fetch = t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:403}))
  assert.equal((await find('jk#123')).status,400)
  assert.deepEqual(await (await find('jk')).json(),{candidates:[],scope:'local'})
  assert.equal(fetch.mock.callCount(),0)
})

test('빈 캐시에서도 KR 경기 참가자를 이름으로 검색하고 비공개 필드는 제외', async t => {
  process.env.ENABLE_SCOUT = 'true'
  process.env.RIOT_API_KEY = 'test'
  const fetch = t.mock.method(globalThis,'fetch',async (url:string) => {
    const host = new URL(url).hostname
    assert.ok(['asia.api.riotgames.com','kr.api.riotgames.com','ddragon.leagueoflegends.com'].includes(host))
    return Response.json(url.includes('challengerleagues') ? {entries:[{puuid:'private'}]} :
      url.includes('by-puuid') ? ['KR_1'] : url.includes('versions') ? ['16.1.1'] :
      url.includes('champion.json') ? {data:{}} : {info:{queueId:420, gameDuration:1500,gameVersion:'16.1.1',
        participants:['J K','JkooN','Other'].map(riotIdGameName=>({riotIdGameName,riotIdTagline:'123',puuid:'private'}))}})
  })
  const result = await (await find('jk')).json()
  assert.deepEqual(result.candidates.map((x:{id:string})=>x.id),['J K#123','JkooN#123'])
  assert.doesNotMatch(JSON.stringify(result),/private/)
  const count = fetch.mock.callCount()
  await find('other')
  assert.equal(fetch.mock.callCount(),count)
})
