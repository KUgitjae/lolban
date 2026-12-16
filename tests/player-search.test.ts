import test from 'node:test'
import assert from 'node:assert/strict'
import { POST } from '../app/api/trends/route.ts'
const find = (name:string) => POST(new Request('http://localhost/api/trends', {method:'POST',body:JSON.stringify({name})}))

test('태그 없는 이름으로 KR 후보를 조회하고 공개 필드만 반환', async t => {
  t.mock.method(globalThis,'fetch', async (url: URL) => {
    assert.equal(url.searchParams.get('keyword'),'jk')
    return Response.json({data:[
      {game_name:'J K',tagline:'1123',profile_image_id:5,puuid:'hidden',tier_info:{tier:'PLATINUM',division:2,lp:43}},
      {gameName:'JkooN',tagLine:'0486',level:438},
      {game_name:'J K',tagline:'1123'}, {game_name:'unrelated',tagline:'123'}
    ]})
  })
  assert.equal((await find('jk#123')).status,400)
  const result = await (await find('jk')).json()
  assert.deepEqual(result.candidates.map((x:{id:string})=>x.id),['J K#1123','JkooN#0486'])
  assert.equal(result.candidates[0].rank,'PLATINUM 2 · 43 LP')
  assert.doesNotMatch(JSON.stringify(result),/hidden/)
})
test('외부 연결 실패와 검색 결과 없음 구분',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:403}))
  assert.equal((await (await find('Jensen')).json()).unavailable,true)
})
