import type { Data } from '../lib/stats'
import { likelyPicks } from '../lib/personal'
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
  trends?:Data, used:string[], members:string[], slots:string[], setPlayer:(role:number,id:string)=>void
  ids:string[], info:ReturnType<typeof useDraftPlayers>
  assign: (id:string,role:number) => void
  own: boolean, side: string, picks: Pick[], raw: Pick[], enemy: Pick[],
  options: ReturnType<typeof laneOptions>, list: Champ[], version: string,
  canPick: boolean, choose: (id:string,role:number) => void
}
export default function LaneBoard({own,side,picks,raw,enemy,options,list,version,canPick,choose,assign,ids,info,members,slots,setPlayer,used,trends}:Props) {
  const [expanded, toggle] = useState(false)
  const team = own ? '우리' : '상대'
  const champ = (id:string) => list.find(c => c.id === id)
  const profileType = dragType(side) + '-profile'
  const unplaced = picks.filter(p => p.role < 0)
  return <section aria-label={team + ' 라인 현황'} className={'lane-board '+side+(expanded?' expanded':'')}>
    <h3>{team} 프로필 <span>예상 TOP 3</span></h3>
    <button className="lane-toggle" onClick={() => toggle(!expanded)} aria-expanded={expanded}>
      {team} 프로필 예상 TOP 3 {expanded ? '▴' : '▾'}
    </button>
    <div className="lane-body">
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
        const forecast = pick ? [] : likelyPicks(player,r,used,list,trends)
        const games = info.forms.get(id)?.filter(g=>g.role===r) || []
        const wins = games.filter(g=>g.win).length
        return <div className="lane-cell" key={role}
          onDragOver={e => {
            if (!e.dataTransfer.types.some(t=>t===dragType(side) || t===profileType)) return
            e.preventDefault()
            e.dataTransfer.dropEffect = 'move'
            e.currentTarget.classList.add('drop-target')
          }}
          onDragLeave={e => e.currentTarget.classList.remove('drop-target')}
          onDrop={e => {
            e.preventDefault()
            e.currentTarget.classList.remove('drop-target')
            const member = e.dataTransfer.getData(profileType)
            if (member && ids.includes(member)) return setPlayer(r,member)
            const id = e.dataTransfer.getData(dragType(side))
            if (id) assign(id,r)
          }}>
          <div className="lane-title"><b>{role}</b>
            {rival && <span>vs {champ(rival.id)?.name || rival.id}</span>}
          </div>
          <div className={id ? "lane-profile" : "lane-profile vacant"}
            draggable={!!id} onDragStart={e=>{
              if (!id) return
              e.dataTransfer.effectAllowed = 'move'
              e.dataTransfer.setData(profileType,id)
            }}>
            {id && (account?.icon != null && version ? <img alt="" src={'https://ddragon.leagueoflegends.com/cdn/'+version+'/img/profileicon/'+account.icon+'.png'}/> :
              <span>{id[0]}</span>)}
            <div>
              {id && <b title={id}>{id}</b>}
              <select aria-label={team+' '+role+' 선수'} title={id || '선수 선택'} value={id}
                onChange={e=>setPlayer(r,e.target.value)}>
                <option value="">{id ? '배정 해제' : '선수 선택'}</option>
                {members.map(member=><option key={member} value={member} disabled={slots.includes(member) && !ids.includes(member)}>
                  {member}{member!==id && ids.includes(member) ? ' · '+roles[ids.indexOf(member)]+'와 교환' : ''}
                </option>)}
              </select>
              {id && <small>{account?.ranked || (result?.error ? '조회 불가' : '조회 중…')}</small>}
            </div>
          </div>
          {games.length>0 && <small>최근 {wins}승 {games.length-wins}패{player?.style && ' · '+player.style.label+' 선호'}</small>}
          {!own && forecast.length > 0 && <>
            <small className="pick-label">{forecast.some(x=>x.personal) ? '예상 픽' : 'KR 다빈도 픽'}</small>
            <ol className="lane-options forecast-cards" aria-label={role+' 상대 예상 픽'}>
              {forecast.map((x,i)=>{
                const c = champ(x.id)
                return <li key={x.id} title={(c?.name || x.id)+' · '+x.evidence}>
                  <Portrait c={c} v={version}/><i>{i+1}</i>
                  <span>{x.personal && '★'}{c?.name || x.id}</span>
                </li>
              })}
            </ol>
          </>}
          {own && forecast.length > 0 && <div className="forecast">
            <small>{forecast.some(x=>x.personal) ? '예상 픽' : 'KR 다빈도 픽'}</small>
            {forecast.map((x,i)=><span key={x.id} title={x.evidence}>
              <b>{i+1}</b>{champ(x.id)?.name || x.id}{!x.personal && <sup>KR</sup>}
            </span>)}
          </div>}
          {pick ? <div className="lane-filled" {...draggablePick(side,pick.id)}>
            <Portrait c={champ(pick.id)} v={version} />
            <b>{champ(pick.id)?.name || pick.id}</b>
            <small>{raw.some(p=>p.role===r) ? '확정' : '추정'}</small>
          </div> : !own ? null : choices.length ? <>
            <small className="pick-label">추천 픽</small>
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
