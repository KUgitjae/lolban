import type { Account as Profile } from '../lib/personal'
import type { Champ } from '../lib/search'
import RiotInput from './RiotInput'
import { useEffect, useState, useRef } from 'react'

export const riotId = /^[^#\r\n]{2,30}#[\p{L}\d]{2,10}$/u

export default function Members({ ids, change, version, assignments, list }: { list: Champ[], assignments: string[], version: string, ids: string[], change: (ids: string[]) => void }) {
  const [selected, select] = useState('')
  const { results, loading, refresh } = useProfiles(ids, selected)
  const [value, fill] = useState('')
  const [error, report] = useState('')
  return <article>
    <h2>멤버 관리 · {ids.length}명</h2>
    <p>멤버를 누르면 솔로 랭크와 챔피언 숙련도 상위 5개를 확인할 수 있습니다.</p>
    <form className="tools" onSubmit={e => {
      e.preventDefault()
      const id = value.trim().normalize()
      if (!riotId.test(id) || id.includes(' #')) return report('게임 이름#태그 형식으로 입력하세요.')
      if (ids.some(x => x.toLowerCase() === id.toLowerCase())) return report('이미 저장된 Riot ID입니다.')
      refresh(id, 1300)
      change([...ids, id])
      report('')
      fill('')
    }}>
      <RiotInput label="Riot ID" ids={ids} version={version} value={value} change={id => { fill(id); report('') }} />
      <button>저장</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {ids.map((id,i) => {
      const expanded = selected === id
      const result = results.get(id)
      const profile = result?.profile
      const message = result?.error || (loading === id ? '조회 중…' : '조회 대기')
      const mains = profile?.mains?.map(m => ({ ...m, champ: list.find(c => c.key === String(m.championId)) }))
      const noData = profile?.mains == null ? '숙련도 조회 불가' : '숙련도 기록 없음'
      return <section key={id}><div className="member-row">
      <button className="member-name" aria-expanded={selected === id} onClick={() => select(selected === id ? '' : id)}>
        <span className="member-heading">
          {profile && version && <img alt="" src={`https://ddragon.leagueoflegends.com/cdn/${version}/img/profileicon/${profile.icon}.png`} />}
          <span><b>{id}</b><small>{profile ? '레벨 ' + profile.level + ' · ' + profile.ranked.split(' · ')[0] : message}</small>
            <small>{assignments[i]}</small></span>
        </span>
        {profile && <span className="member-mains">{mains?.length ? mains.slice(0,3).map(m =>
          <span key={m.championId}>{m.champ && <img alt="" src={icon(version,m.champ)} />}{m.champ?.name || '#' + m.championId}</span>) : noData}</span>}
        <span className="member-toggle">{expanded ? '접기 ▴' : '상세 보기 ▾'}</span>
      </button>
      <button aria-label={id + ' 삭제'} onClick={() => {
        if (confirm(id + ' 멤버를 삭제하고 팀 배정을 해제할까요?')) {
          report('')
          if (selected === id) select('')
          refresh(id)
          change(ids.filter(x => x !== id))
        }
      }}>삭제</button>
    </div>
      {expanded && <div className="member-info" aria-live="polite">
        {profile ? <>
          <b>KR 솔로 랭크</b>　{profile.ranked}
          <h3>주 챔피언 · 누적 숙련도 순</h3>
          {mains?.length ? mains.map((m,index) => <div className="mastery-row" key={m.championId}>
            <span>{index+1}</span>
            {m.champ && <img alt="" src={icon(version,m.champ)} />}
            <b>{m.champ?.name || '챔피언 #' + m.championId}</b>
            <span>Lv. {m.championLevel}</span><span>{m.championPoints.toLocaleString('ko-KR')}점</span>
          </div>) : noData}
        </> : message}
        {result && <button onClick={() => refresh(id)}>다시 조회</button>}
      </div>}
    </section>})}
  </article>
}

const icon = (version: string, c: Champ) => `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${c.image.full}`
type Result = { profile?: Profile, error?: string }
const cache = new Map<string, {profile: Profile, time: number}>()

function cachedProfile(id:string) {
  const key = 'lolban-profile:' + id
  let entry = cache.get(id)
  try {
    if (!entry) entry = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (entry && Date.now() - entry.time >= 300000) sessionStorage.removeItem(key)
  } catch { /* Browser storage is optional. */ }
  return entry && Date.now() - entry.time < 300000 ? entry.profile : undefined
}

// Space out the four Riot calls per member and prioritize the expanded row.
export function useProfiles(ids: string[], selected: string) {
  const [results, set] = useState(() => new Map<string, Result>(ids.flatMap(id => {
    const profile = cachedProfile(id)
    return profile ? [[id, {profile}] as const] : []
  })))
  useEffect(() => {
    set(prev => {
      const updated = new Map(prev)
      for (const id of ids) {
        const profile = cachedProfile(id)
        if (profile) updated.set(id, {profile})
      }
      return updated
    })
  }, [ids])
  const [loading, load] = useState('')
  const [readyAt, schedule] = useState(0)
  const retrying = useRef('')
  const activeIds = useRef(ids)
  useEffect(() => { activeIds.current = ids }, [ids])
  const next = selected && !results.has(selected) ? selected : ids.find(id => !results.has(id))
  const current = loading && ids.includes(loading) ? loading : next
  useEffect(() => {
    if (!current) { load(''); return }
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      const cached = cachedProfile(current)
      if (cached) {
        set(prev => new Map(prev).set(current,{profile:cached}))
        load('')
        return
      }
      load(current)
      const started = Date.now()
      let result: Result
      let disabled = false
      try {
        const res = await fetch('/api/profile', { method:'POST', headers:{'Content-Type':'application/json'},
          body:JSON.stringify({ id: current, details:true }), signal:controller.signal })
        if (res.status === 429 && retrying.current !== current) {
          retrying.current = current
          schedule(Date.now() + 1400)
          return
        }
        disabled = res.status === 503
        if (!res.ok) throw new Error(disabled ? '서버에서 Riot 조회가 꺼져 있습니다.' :
          res.status === 429 ? '조회 제한 · 잠시 후 다시 시도하세요.' :
          res.status === 404 ? 'KR 계정을 찾지 못했습니다.' : 'Riot ID와 서버 연결을 확인하세요.')
        const profile: Profile = await res.json()
        if (controller.signal.aborted) return
        cache.set(current, {profile, time:Date.now()})
        try { sessionStorage.setItem('lolban-profile:' + current, JSON.stringify(cache.get(current))) } catch {}
        result = {profile}
      } catch (e) {
        if (controller.signal.aborted) return
        result = {error:e instanceof Error ? e.message : '조회 실패'}
      }
      set(prev => {
        const updated = new Map(prev).set(current, result)
        if (disabled) for (const id of activeIds.current) if (!updated.has(id)) updated.set(id, result)
        return updated
      })
      retrying.current = ''
      schedule(Math.max(started + 1400, Date.now() + 100))
      load('')
    }, Math.max(0, readyAt - Date.now()))
    return () => { clearTimeout(timer); controller.abort() }
  }, [current, readyAt])

  function refresh(id: string, delay = 0) {
    cache.delete(id)
    try { sessionStorage.removeItem('lolban-profile:' + id) } catch {}
    set(prev => { const updated = new Map(prev); updated.delete(id); return updated })
    schedule(Date.now() + delay)
  }
  return { results, loading, refresh }
}
