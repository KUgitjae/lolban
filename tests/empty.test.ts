import test from 'node:test'
import assert from 'node:assert/strict'
import {recommend} from '../lib/engine.ts'
import {fresh} from '../lib/stats.ts'
import {infer} from '../lib/tactics.ts'
import {GET} from '../app/api/trends/route.ts'
const champs=['Jinx','Ashe','Lulu','Leona','Janna','Braum','Sivir'].map(id=>({id,name:id,tags:[],image:{full:''}}))
const d=fresh('16.1','test')
test('미배정, 추정 라인, 최근 밴, 표본 부족',()=>{
 const picks=[{id:'Jinx',role:-1}]
 assert.equal(infer(picks,d)[0].role,3)
 const res=recommend(champs,d,{},['Jinx'],picks,[],[],[],false)
 assert.ok(res.length && res.every(x=>x.r!==3&&x.estimate===null))
 assert.ok(res.some(x=>x.reasons.includes('지속 딜러 보호')))
 const first=recommend(champs,d,{},[],[],[],[],[],true,-1,{...d,games:15,bans:{Sivir:12}})[0]
 assert.equal(first.id,'Sivir')
})
test('유효한 최근 경기만 집계하고 Riot 계정은 응답에서 제외',async t=>{
 process.env.ENABLE_SCOUT='true';process.env.RIOT_API_KEY='test-key'
 const participants=Array.from({length:10},(_,i)=>({teamId:i<5?100:200,teamPosition:['TOP','JUNGLE','MIDDLE','BOTTOM','UTILITY'][i%5],championName:'C'+i,win:i<5,physicalDamageDealtToChampions:1,magicDamageDealtToChampions:0}))
 t.mock.method(globalThis,'fetch',async(url:string)=>Response.json(
 url.includes('challengerleagues')?{entries:[{puuid:'private-id'}]}:
 url.includes('by-puuid')?['KR_1','KR_1']:url.includes('versions')?['16.1.2']:
 url.includes('champion.json')?{data:{Jinx:{key:'222',id:'Jinx'}}}:
 {info:{participants,queueId:420,gameVersion:'16.1.33',gameDuration:1600,teams:[{bans:[{championId:222}]}]}}))
 const result=await (await GET()).json()
 assert.equal(result.data.games,1)
 assert.equal(result.data.bans.Jinx,1)
 assert.doesNotMatch(JSON.stringify(result),/private-id|test-key/)
})