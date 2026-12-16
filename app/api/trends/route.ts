import { profileCandidate } from '../../../lib/playerSearch.ts'
import { suggestions, type Candidate } from '../../../lib/suggestions.ts'
import {riot} from '../../../scripts/riot.ts'
import {aggregate,fresh,type Data} from '../../../lib/stats.ts'
export const maxDuration=60
let cache: {time:number,data?:Data,status:string}|undefined
let pending: Promise<NonNullable<typeof cache>>|undefined
let directory = new Map<string, Candidate>()
async function sample(){
 const time=Date.now()
 try{
 const result=await riot('/lol/league/v4/challengerleagues/by-queue/RANKED_SOLO_5x5',true)
 const players=result.entries.filter((x:{puuid:string})=>x.puuid).slice(0,4)
 if(!players.length)return {time,status:'Riot 응답 · 기준 유저 없음'}
 const ids=new Set<string>()
 for(const p of players){
 const matches:string[]=await riot('/lol/match/v5/matches/by-puuid/'+encodeURIComponent(p.puuid)+'/ids?queue=420&count=5')
 for(const id of matches)if(/^KR_\d+$/.test(id))ids.add(id)
 }
 const cdn='https://ddragon.leagueoflegends.com/'
 const [version]=await (await fetch(cdn+'api/versions.json',{signal:AbortSignal.timeout(5000)})).json()
 const roster=await (await fetch(cdn+'cdn/'+version+'/data/ko_KR/champion.json',{signal:AbortSignal.timeout(5000)})).json()
 const names=Object.fromEntries(Object.values(roster.data as Record<string,{key:string,id:string}>).map(c=>[c.key,c.id]))
 const data=fresh(version.split('.').slice(0,2).join('.'),'KR 챌린저 유저 최근 경기')
 const profiles = new Map<string, Candidate>()
 for(const id of ids){
 if(Date.now()-time>35000)break
 await new Promise(resolve=>setTimeout(resolve,300))
 const {info}=await riot('/lol/match/v5/matches/'+id)
 aggregate(data,info,names)
 for (const p of info.participants) {
   const candidate = profileCandidate(p.riotIdGameName, p.riotIdTagline, p.profileIcon, p.summonerLevel, 'KR 랭크')
   if (candidate) profiles.set(candidate.id, candidate)
 }
 }
 directory = profiles
 return {time,status:data.games?'Riot 연결됨':'Riot 연결됨 · 현 패치 표본 없음',data}
 }catch(e){
 directory.clear()
 const code=String(e).match(/HTTP (\d+)/)?.[1]
 return {time,status:code==='403'||code==='401'?'Riot 키 만료 또는 권한 확인':code==='429'?'Riot 호출 제한':code?'Riot 오류 '+code:'연결 실패 · Riot / Data Dragon 확인'}
 }
}
function enabled() {
  return !!process.env.RIOT_API_KEY && process.env.ENABLE_SCOUT === 'true'
}
async function refresh(){
 if(!cache||Date.now()-cache.time>(cache.data?.games?3600000:120000)){
 pending??=sample().finally(()=>{pending=undefined})
 cache=await pending
 }
 return cache
}
export async function GET(){
 if (!enabled()) return Response.json({status:'실시간 조회 꺼짐'})
 return Response.json(await refresh(),{headers:{'Cache-Control':'no-store'}})
}
export async function POST(req: Request) {
  const name = (await req.json().catch(() => null))?.name
  if (typeof name !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N} ]{1,29}$/u.test(name) || name.trim().length < 2)
    return Response.json({}, { status: 400 })
  if (!enabled()) return Response.json({ candidates: [], scope: 'local' })
  const snapshot = await refresh()
  const candidates = suggestions(name, [], [], [], undefined, [...directory.values()])
  return Response.json({ candidates, scope: snapshot.data ? 'kr' : 'local' },
    { headers: { 'Cache-Control': 'no-store' } })
}
