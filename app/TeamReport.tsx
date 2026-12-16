import { masteryTop } from '../lib/personal'
import { useState } from 'react'
import type { Data } from '../lib/stats'
import { roles } from '../lib/config'
import type { Pick } from '../lib/draft'
import type { useDraftPlayers } from './useDraftPlayers'
import { Portrait } from './Grid'

export default function TeamReport({ own, ids, info, version, picks, used, name, data, opposite }: {
  data:Data, opposite:Pick[], own:boolean, ids:string[], info:ReturnType<typeof useDraftPlayers>, version:string,
  picks:Pick[], used:string[], name:(id:string)=>string
}) {
  const [expanded, toggle] = useState(false)
  const assigned = ids.filter(Boolean).length
  const games = ids.flatMap(id => info.forms.get(id) || [])
  return <section className={'team-report' + (expanded ? ' expanded' : '')}>
    <button className="report-toggle" aria-expanded={expanded} onClick={() => toggle(!expanded)}>
      {own ? '우리' : '상대'} 리포트 · {assigned}/5 {expanded ? '▴' : '▾'}
    </button>
    <div className="report-body">
    <h3>{own ? '우리 팀' : '상대 팀'} 리포트 <span>{assigned}/5</span></h3>
    {games.length > 0 && <small>최근 솔랭 합산 · {games.filter(g => g.win).length}승 {games.filter(g => !g.win).length}패</small>}
    {!assigned && <small>프로필에서 선수를 선택하면 랭크와 숙련도 순위이 표시됩니다.</small>}
    {ids.map((id,r) => {
      const pick = picks.find(p => p.role === r)
      if (!id && !pick) return null
      const rival = opposite.find(p => p.role === r)
      const stat = pick && data.base?.[pick.id + ':' + r]
      const pair = pick && rival && data.pairs?.[pick.id + ':' + r + '-' + rival.id + ':' + r]
      const result = info.results.get(id)
      const profile = result?.profile
      const played = info.forms.get(id)?.filter(g => g.role === r) || []
      const mains = masteryTop(profile)
      return <div className="report-line" key={r}>
        <div><b>{roles[r]}</b><span title={id}>{id || '미배정'}</span></div>
        {id && <small>{profile ? profile.ranked.split(' · ').slice(0,2).join(' · ') : result?.error ? '프로필 조회 불가' : '조회 중…'}</small>}
        {pick && <small>픽 · {name(pick.id)}</small>}
        {stat && stat.n >= 30 && <small>KR {stat.n}전 · 승률 {(100 * stat.w / stat.n).toFixed(1)}%</small>}
        {pair && rival && pair.n >= 30 && <small>vs {name(rival.id)} · {pair.w}승 {pair.n-pair.w}패</small>}
        {played.length > 0 && <small>동일 라인 {played.filter(g=>g.win).length}승 {played.filter(g=>!g.win).length}패</small>}
        {mains.length > 0 && <div className="report-mains">{mains.map((m,i) => {
          const c = info.roster.get(m.championId)
          const taken = c && used.includes(c.id)
          return <span key={m.championId} className={taken ? 'taken' : ''} title={`${c?.name || m.championId} · ${m.championPoints.toLocaleString('ko-KR')}점${taken?' · 선택 불가':''}`}>
            <Portrait c={c} v={version} /><b>{i+1}</b> {c?.name || m.championId}
            <em>Lv.{m.championLevel}</em><em>{m.championPoints.toLocaleString('ko-KR')}점</em>
          </span>
        })}</div>}
      </div>
    })}
    </div>
  </section>
}
