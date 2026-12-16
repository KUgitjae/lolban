import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh } from '../lib/stats.ts'
import { profileFor, pressure, masteryTop, likelyPicks } from '../lib/personal.ts'
import { recommend } from '../lib/engine.ts'
import { POST } from '../app/api/form/route.ts'

const data = fresh('16.1','test')
const champs = ['Ashe','Jinx','Sivir','Garen'].map((id,i)=>({id,key:String(i+1),name:id,tags:[],image:{full:''}}))
const roster = new Map(champs.map(c=>[Number(c.key),c]))
const account = {level:45,icon:1,ranked:'GOLD I',tier:'GOLD',mains:[{championId:2,championPoints:500000,championLevel:14}]}
const player = profileFor('Player#AB',3,account,[{championId:2,role:3,win:true}],roster,data)!
const other = profileFor('Enemy#CD',3,{...account,tier:'MASTER',mains:[{...account.mains[0],championId:1}]},[],roster,data)!
const us = [undefined,undefined,undefined,player]
const them = [undefined,undefined,undefined,other]

test('배정 ID의 동일 라인 주력 픽, 상대 주력 밴, 티어 보정 상한',()=>{
  assert.equal(pressure(other,player),3)
  assert.equal(pressure(player,undefined),0)
  const picks = recommend(champs,data,{},[],[],[],us,them,false,3)
  assert.equal(picks[0].id,'Jinx')
  assert.ok(picks[0].reasons.join().includes('최근 동일 라인 1승'))
  const bans = recommend(champs,data,{},[],[],[],us,them,true,3)
  assert.equal(bans[0].id,'Ashe')
  assert.ok(bans.find(x=>x.id==='Jinx')?.reasons.join().includes('보호'))
  assert.equal(recommend(champs,data,{},[],[],[],them,us,false,3)[0].id,'Ashe')
  assert.equal(recommend(champs,data,{},['Jinx'],[],[],us,them,false,3).some(x=>x.id==='Jinx'),false)
})
test('다른 포지션 숙련도와 미조회 정보는 중립 처리',()=>{
  const top = profileFor('Top#AB',0,account,[{championId:2,role:3,win:true}],roster,data)
  assert.deepEqual(top?.pools,{})
  assert.deepEqual(recommend(champs,data,{},[],[],[],[top],[],false,0),recommend(champs,data,{},[],[],[],[],[],false,0))
})
test('최근 경기 중복·다시하기·타 서버 제외, 해당 계정의 결과만 반환',async t=>{
  process.env.ENABLE_SCOUT='true'
  process.env.RIOT_API_KEY='test'
  t.mock.method(globalThis,'fetch',async (url:string)=>Response.json(
    url.includes('by-riot-id')?{puuid:'private'}:
    url.includes('by-puuid')?['KR_1','KR_1','KR_2','NA_3']:
    {info:{queueId:420,gameDuration:url.endsWith('KR_2')?180:1500,participants:[
      {puuid:'someone',championId:1,teamPosition:'TOP',win:false},
      {puuid:'private',championId:2,teamPosition:'BOTTOM',win:true}]}}))
  const res = await POST(new Request('http://localhost/api/form',{method:'POST',body:JSON.stringify({id:'Test#AB'})}))
  assert.deepEqual(await res.json(),{games:[{championId:2,role:3,win:true}]})
})

test('상대만 배정해도 동일 숙련도라면 높은 티어를 먼저 저격하고 이미 나온 라인은 제외', () => {
  const top = {name:'Top#AB',tier:'SILVER',pools:{'Garen:0':5}}
  const adc = {name:'Bot#CD',tier:'MASTER',pools:{'Ashe:3':5}}
  const foes = [top,undefined,undefined,adc]
  const bans = recommend(champs,data,{},[],[],[],[],foes,true)
  assert.equal(bans[0].target?.name,adc.name)
  assert.equal(bans[1].target?.name,top.name)
  assert.ok(bans[0].short.includes('저격'))
  const later = recommend(champs,data,{},['Jinx'],[],[{id:'Jinx',role:3}],[],foes,true)
  assert.equal(later[0].id,'Garen')
  assert.ok(later.every(x => x.r !== 3))
  const mirrored = recommend(champs,data,{},[],[],[],[undefined,undefined,undefined,adc],foes,true)
  assert.equal(mirrored[0].id,'Garen')
  assert.equal(mirrored.find(x=>x.id==='Ashe')?.target,undefined)
})

test('티어 단독은 저격 근거가 아니며 선점은 상대 라인이 열렸을 때만 적용', () => {
  const ranked = {name:'Bot#AB',tier:'CHALLENGER',pools:{}}
  const noMain = recommend(champs,data,{},[],[],[],[],[undefined,undefined,undefined,ranked],true)
  assert.ok(noMain.every(x=>!x.target && x.short))
  const first = recommend(champs,data,{},[],[],[],[],them,false,3)
  assert.equal(first.find(x=>x.id==='Ashe')?.target?.name,other.name)
  const later = recommend(champs,data,{},['Jinx'],[],[{id:'Jinx',role:3}],[],them,false,3)
  assert.ok(later.every(x=>!x.target))
})

test('같은 라인의 반복 플레이만 유형 추천에 반영한다',()=>{
  const list = champs.map(c=>({...c,tags:['Marksman']}))
  const map = new Map(list.map(c=>[Number(c.key),c]))
  const game = {championId:1,role:3,win:true}
  const one = profileFor('원딜',3,undefined,[game,{...game,role:4}],map,data)
  assert.equal(one?.style,undefined)
  const adc = profileFor('원딜',3,undefined,[game,game],map,data)
  assert.equal(adc?.favorite?.count,2)
  const picks = recommend(list,data,{},[],[],[],[undefined,undefined,undefined,adc],[],false,3)
  assert.equal(picks[0].id,'Ashe')
  assert.equal(picks.find(x=>x.id==='Sivir')?.fit?.label,'원거리 딜러')
})

test('예상 픽은 선수의 동일 라인 기록만 사용하고 이미 밴픽된 챔피언을 제외',()=>{
  assert.deepEqual(likelyPicks(player,3,[]).map(x=>x.id),['Jinx'])
  assert.deepEqual(likelyPicks(player,3,['Jinx']),[])
  assert.deepEqual(likelyPicks(player,2,[]),[])
  assert.deepEqual(likelyPicks(undefined,3,[]),[])
})

test('숙련도 순위와 라인별 예상 픽은 별도로 계산하고 KR 후보만 구분한다',()=>{
  const a = {...account,mains:[{championId:1,championLevel:3,championPoints:1000},...account.mains]}
  const games = [1,1,2].map(championId=>({championId,role:3,win:championId===2}))
  const p = profileFor('adc',3,a,games,roster,data)
  const d = fresh('16.1','KR')
  d.base['Sivir:3']={n:100,w:60,ad:0,ap:0,early:{n:0,w:0},late:{n:0,w:0}}
  assert.equal(masteryTop(a)[0].championId,2)
  assert.deepEqual(likelyPicks(p,3,[],champs,d).map(x=>[x.id,x.personal]),[['Ashe',true],['Jinx',true],['Sivir',false]])
  assert.deepEqual(likelyPicks(p,3,['Ashe'],champs,d).map(x=>x.id),['Jinx','Sivir'])
})

test('고티어 상대 주력 밴은 숙련 한 단계 차이를 넘고, 우리 티어가 낮으면 격차도 반영',()=>{
  const top = {name:'Top',tier:'SILVER',pools:{'Garen:0':5}}
  const bot = {name:'Bot',tier:'MASTER',pools:{'Ashe:3':4}}
  const foes = [top,undefined,undefined,bot]
  const bans = recommend(champs,data,{},[],[],[],[],foes,true)
  assert.equal(bans[0].id,'Ashe')
  assert.ok(bans[0].tierReason.includes('MASTER'))
  const gap = recommend(champs,data,{},[],[],[],us,foes,true)
  assert.ok(gap[0].score>bans[0].score)
  const picks = recommend(champs,data,{},[],[],[],us,foes,false,3)
  assert.ok(picks.find(x=>x.id==='Jinx')!.tierBonus>0)
  assert.equal(picks.find(x=>x.id==='Sivir')!.tierBonus,0)
})

test('실버 III 미드의 라인 주력은 브론즈 I 고숙련 탑보다 먼저 밴한다',()=>{
  const list = ['Anivia','Hwei','Ahri'].map((id,i)=>({id,key:String(i+1),name:id,tags:[],image:{full:''}}))
  const map = new Map(list.map(c=>[Number(c.key),c]))
  const top = profileFor('Top',0,{...account,tier:'BRONZE',ranked:'BRONZE I · 15 LP',
    mains:[{championId:1,championLevel:18,championPoints:167313}]},
    [{championId:1,role:0,win:true}],map,data)
  const mid = profileFor('Mid',2,{...account,tier:'SILVER',ranked:'SILVER III · 71 LP',
    mains:[{championId:2,championLevel:4,championPoints:12000},{championId:3,championLevel:3,championPoints:7000}]},[],map,data)
  const bans = recommend(list,data,{},[],[],[],[],[top,undefined,mid],true)
  assert.deepEqual(bans.map(x=>x.id),['Hwei','Ahri','Anivia'])
  assert.equal(bans[0].target?.rankLabel,'SILVER III')
  assert.ok(bans[1].score>bans[2].score)
})
