import { useState } from 'react'
import { roles } from '../lib/config'
import type { Pick } from '../lib/draft'
import type { laneOptions } from '../lib/counter'
import type { Champ } from '../lib/search'
import { Portrait } from './Grid'

type Props = {
  own: boolean, side: string, picks: Pick[], raw: Pick[], enemy: Pick[],
  options: ReturnType<typeof laneOptions>, list: Champ[], version: string,
  canPick: boolean, choose: (id:string,role:number) => void
}
export default function LaneBoard({own,side,picks,raw,enemy,options,list,version,canPick,choose}:Props) {
  const [expanded, toggle] = useState(false)
  const team = own ? '우리' : '상대'
  const champ = (id:string) => list.find(c => c.id === id)
  const unplaced = picks.filter(p => p.role < 0)
  return <section aria-label={team + ' 라인 현황'} className={'lane-board '+side+(expanded?' expanded':'')}>
    <h3>{team} 라인 <span>TOP 3</span></h3>
    <button className="lane-toggle" onClick={() => toggle(!expanded)} aria-expanded={expanded}>
      {team} 라인 TOP 3 {expanded ? '▴' : '▾'}
    </button>
    <div className="lane-body">
      <small>맞라인 상성·스킬 대응 우선</small>
      <small>{canPick ? '후보 선택 시 해당 라인 확정' : '픽 차례에 선택 가능'}</small>
      {!!unplaced.length && <small>라인 지정 필요 · {unplaced.map(p => champ(p.id)?.name || p.id).join(', ')}</small>}
      {roles.map((role,r) => {
        const pick = picks.find(p => p.role === r)
        const rival = enemy.find(p => p.role === r)
        const choices = options[r]
        return <div className="lane-cell" key={role}>
          <div className="lane-title"><b>{role}</b>
            <span>{rival ? 'vs '+(champ(rival.id)?.name || rival.id) : '맞라인 미정'}</span>
          </div>
          {pick ? <div className="lane-filled">
            <Portrait c={champ(pick.id)} v={version} />
            <b>{champ(pick.id)?.name || pick.id}</b>
            <small>{raw.some(p=>p.role===r) ? '확정' : '추정'}</small>
          </div> : choices.length ? <>
            <div className="lane-options">
              {choices.map((x,i) => <button key={x.id} disabled={!canPick}
                aria-label={`${team} ${role} ${i+1}위 ${x.champ.name} 픽`}
                title={x.reason} onClick={()=>choose(x.id,r)}>
                <Portrait c={x.champ} v={version}/><i>{i+1}</i><span>{x.champ.name}</span>
              </button>)}
            </div>
            <details className="lane-explain">
              <summary>1위 · {choices[0].reason}</summary>
              {choices.map(x => <div key={x.id}><b>{x.champ.name}</b> · {x.reason}
                {x.duel && x.tactic && ' · '+x.tactic}
                <small>{x.reasons.slice(1).join(' · ')}</small></div>)}
            </details>
          </> : <small>{list.length ? '남은 후보 없음' : '챔피언 조회 대기'}</small>}
        </div>
      })}
    </div>
  </section>
}
