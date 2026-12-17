import { useState } from 'react'
import { roles } from '../lib/config'
import { championTier } from '../lib/engine'
import { suits } from '../lib/tactics'
import { search, type Champ } from '../lib/search'
import type { Data } from '../lib/stats'
import { Portrait } from './Grid'

export default function Champions({list,version,data,error}:{
  list:Champ[], version:string, data:Data, error:boolean
}) {
  const [role,setRole] = useState(0)
  const [query,setQuery] = useState('')
  const picks = list.map(c=>({c,rating:championTier(data,c.id,role)}))
    .filter(({c,rating})=>rating || suits(c.id,role))
    .sort((a,b)=>(b.rating?.power ?? -1)-(a.rating?.power ?? -1))
  const matches = new Set(search(list,query))
  const groups = ['S','A','B','C',''].map(tier=>({
    tier, rows:picks.filter(x=>(x.rating?.tier || '')===tier && matches.has(x.c))
  })).filter(group=>group.rows.length)
  return <section className="champ-book">
    <div className="book-head"><h1>라인별 챔피언</h1>
      <input type="search" aria-label="챔피언 검색" placeholder="이름 · 초성 검색" value={query} onChange={e=>setQuery(e.target.value)}/>
    </div>
    <div className="book-roles">{roles.map((name,i)=>
      <button key={name} aria-pressed={role===i} onClick={()=>setRole(i)}>{name}</button>)}</div>
    <p>{roles[role]} · {picks.length}개　{picks.some(x=>x.rating) ? 'KR 자체 티어 · 현 패치 라인별 30픽 이상' : '기본 픽 목록 · 가나다순'}</p>
    {groups.map(({tier,rows})=><section className="book-row" key={tier}>
      <h2 data-tier={tier}>{tier || '미집계'}</h2>
      <div>{rows.map(({c,rating})=><div className="book-champ" key={c.id}>
        <Portrait c={c} v={version}/><b>{c.name}</b>
        {rating && <small>{rating.stat.n}픽 · 승률 {(rating.stat.w/rating.stat.n*100).toFixed(1)}%</small>}
      </div>)}</div>
    </section>)}
    {!groups.length && <p>{error ? '챔피언 조회 실패' : !list.length ? '불러오는 중…' : '해당 라인에 검색 결과가 없습니다.'}</p>}
  </section>
}
