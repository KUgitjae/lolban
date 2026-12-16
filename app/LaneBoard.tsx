import { useState } from 'react'
import { roles } from '../lib/config'
import type { Pick } from '../lib/draft'
import type { laneOptions } from '../lib/counter'
import type { Champ } from '../lib/search'
import { Portrait } from './Grid'

const dragType = (side:string) => 'application/x-lolban-' + side.toLowerCase()
export function draggablePick(side:string, id:string) {
  return {
    draggable: true,
    title: '같은 팀 라인에 드래그하여 이동 또는 교환',
    onDragStart(e: React.DragEvent) {
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData(dragType(side), id)
    }
  }
}

import type { useDraftPlayers } from './useDraftPlayers'
type Props = {
  ids:string[], info:ReturnType<typeof useDraftPlayers>
  assign: (id:string,role:number) => void
  own: boolean, side: string, picks: Pick[], raw: Pick[], enemy: Pick[],
  options: ReturnType<typeof laneOptions>, list: Champ[], version: string,
  canPick: boolean, choose: (id:string,role:number) => void
}
export default function LaneBoard({own,side,picks,raw,enemy,options,list,version,canPick,choose,assign,ids,info}:Props) {
  const [expanded, toggle] = useState(false)
  const team = own ? '우리' : '상대'
  const champ = (id:string) => list.find(c => c.id === id)
  const unplaced = picks.filter(p => p.role < 0)
  return <section aria-label={team + ' 라인 현황'} className={'lane-board '+side+(expanded?' expanded':'')}>
    <h3>{team} 프로필 <span>{own ? '추천 TOP 3' : '상대 분석'}</span></h3>
    <button className="lane-toggle" onClick={() => toggle(!expanded)} aria-expanded={expanded}>
      {team} 프로필 {own && 'TOP 3'} {expanded ? '▴' : '▾'}
    </button>
    <div className="lane-body">
      {own && <small>라인 전적 · 숙련도 · 맞라인 상성</small>}
      {own && <small>{canPick ? '후보 선택 시 해당 라인 확정' : '픽 차례에 선택 가능'}</small>}
      {!!picks.length && <small>픽을 드래그해 라인 이동 · 교환</small>}
      {unplaced.map(p => <div key={p.id} className="lane-filled" {...draggablePick(side,p.id)}>
        <Portrait c={champ(p.id)} v={version}/>{champ(p.id)?.name || p.id}<small>미확정</small>
      </div>)}
      {roles.map((role,r) => {
        const pick = picks.find(p => p.role === r)
        const rival = enemy.find(p => p.role === r)
        const choices = options[r] || []
        const id = ids[r]
        const result = info.results.get(id)
        const account = result?.profile
        const player = info.players[(side==='B'?0:5)+r]
        const games = info.forms.get(id)?.filter(g=>g.role===r) || []
        const wins = games.filter(g=>g.win).length
        const main = account?.mains?.[0]
        const mainName = main && info.roster.get(main.championId)?.name
        return <div className="lane-cell" key={role}
          onDragOver={e => {
            if (!e.dataTransfer.types.includes(dragType(side))) return
            e.preventDefault()
            e.dataTransfer.dropEffect = 'move'
            e.currentTarget.classList.add('drop-target')
          }}
          onDragLeave={e => e.currentTarget.classList.remove('drop-target')}
          onDrop={e => {
            e.preventDefault()
            e.currentTarget.classList.remove('drop-target')
            const id = e.dataTransfer.getData(dragType(side))
            if (id) assign(id,r)
          }}>
          <div className="lane-title"><b>{role}</b>
            <span>{rival ? 'vs '+(champ(rival.id)?.name || rival.id) : '맞라인 미정'}</span>
          </div>
          <div className="lane-profile">
            {account?.icon != null && version ? <img alt="" src={'https://ddragon.leagueoflegends.com/cdn/'+version+'/img/profileicon/'+account.icon+'.png'}/> :
              <span>{id?.[0] || role[0]}</span>}
            <div><b title={id}>{id || '멤버 미배정'}</b>
              <small>{!id ? (own ? '기본 추천' : '멤버 선택 대기') : account?.ranked || (result?.error ? '조회 불가' : '조회 중…')}</small>
            </div>
          </div>
          {games.length>0 && <small>최근 {role} {wins}승 {games.length-wins}패{player?.style && ' · '+player.style.label+' 선호'}</small>}
          {player?.favorite ? <small>최근 {player.favorite.name} {player.favorite.count}판</small> :
            mainName && <small>숙련 1위 · {mainName}</small>}
          {pick ? <div className="lane-filled" {...draggablePick(side,pick.id)}>
            <Portrait c={champ(pick.id)} v={version} />
            <b>{champ(pick.id)?.name || pick.id}</b>
            <small>{raw.some(p=>p.role===r) ? '확정' : '추정'}</small>
          </div> : !own ? <small className="waiting-pick">픽 대기</small> : choices.length ? <>
            <div className="lane-options">
              {choices.map((x,i) => <button key={x.id} disabled={!canPick}
                aria-label={`${team} ${role} ${i+1}위 ${x.champ.name} 픽`}
                title={x.reason} onClick={()=>choose(x.id,r)}>
                <Portrait c={x.champ} v={version}/><i>{i+1}</i><span>{x.personal && '★'}{x.champ.name}</span>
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
