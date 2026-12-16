import {roles} from '../lib/config'
import {Portrait} from './Grid'
import type {Champ} from '../lib/search'
import type {Data} from '../lib/stats'
export default function Home({go,members,turn,games,list,v,data,live,status}:{go:(i:number)=>void,members:number,turn:number,games:number,list:Champ[],v:string,data:Data,live?:Data,status:string}){
 const stats=live?.games?live:data
 const cards=[
 ['멤버 관리','포지션별 챔피언 풀과 숙련도',members+'명 저장','Thresh'],
 ['맞라이너 분석','두 Riot ID 비교와 연습 추천','최근 솔로랭크','Yasuo'],
 ['내전 기록','지난 밴픽과 승패 돌아보기',games+'경기','Azir']]
 return <div className="home">
 <section className="hero">
 <div className="seal" aria-hidden="true"/>
 <div className="intro"><div className="eyebrow">소환사의 협곡　◆　5 대 5 내전</div>
 <h1>밴픽 전략실</h1>
 <p>상대의 선택을 읽고, 우리 조합에 맞는<br/>다음 한 수를 찾아보세요.</p>
 <button className="launch" onClick={()=>go(0)}>{turn?'밴픽 이어하기':'밴픽 시작'}　❯</button></div>
 </section>
 <div className="destinations">{cards.map(([title,desc,label,id],i)=><button key={title} onClick={()=>go(i+1)} style={{backgroundImage:'linear-gradient(90deg,#06111cf7 12%,#07121ccc 47%,#07121c25),url(https://ddragon.leagueoflegends.com/cdn/img/champion/splash/'+id+'_0.jpg)'}}>
 <small>{label}</small><h2>{title}　›</h2><span>{desc}</span></button>)}</div>
 <section className="meta"><h2>{stats.games?'라인별 주요 픽':'추천 기준'}</h2><small>{status} {stats.games?' · '+stats.source+' · '+stats.patch+' · '+Math.round(stats.games)+'경기 (표본 한정)':' · 통계 없이도 멤버 숙련도와 챔피언 역할로 추천합니다.'}</small>
 {stats.games>0&&<div className="leaders">{roles.map((r,i)=>{
 const best=Object.entries(stats.base).filter(([k])=>k.endsWith(':'+i)).sort((a,b)=>b[1].n-a[1].n)[0]
 if(!best)return null
 const c=list.find(c=>c.id===best[0].split(':')[0])
 return <div key={r}><Portrait c={c} v={v}/><div><small>{r} · {Math.round(best[1].n)}픽</small>{c?.name||best[0].split(':')[0]}</div></div>
 })}</div>}</section></div>
}