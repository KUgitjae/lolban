import RiotInput from './RiotInput'
import { useEffect, useState } from 'react'

export const riotId = /^[^#\r\n]{2,30}#[\p{L}\d]{2,10}$/u

export default function Members({ ids, change, version, assignments }: { assignments: string[], version: string, ids: string[], change: (ids: string[]) => void }) {
  const [selected, select] = useState('')
  const [value, fill] = useState('')
  const [error, report] = useState('')
  return <article>
    <h2>멤버 관리 · {ids.length}명</h2>
    <p>이 브라우저에 저장한 Riot ID를 밴픽에서 라인별로 선택할 수 있습니다.</p>
    <form className="tools" onSubmit={e => {
      e.preventDefault()
      const id = value.trim().normalize()
      if (!riotId.test(id) || id.includes(' #')) return report('게임 이름#태그 형식으로 입력하세요.')
      if (ids.some(x => x.toLowerCase() === id.toLowerCase())) return report('이미 저장된 Riot ID입니다.')
      change([...ids, id])
      report('')
      fill('')
    }}>
      <RiotInput label="Riot ID" ids={ids} version={version} value={value} change={id => { fill(id); report('') }} />
      <button>저장</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {ids.map((id,i) => <section key={id}><div className="member-row">
      <button className="member-name" aria-expanded={selected === id} onClick={() => select(selected === id ? '' : id)}>
        {selected === id ? '▾' : '▸'} {id}<small>{assignments[i]}</small>
      </button>
      <button aria-label={id + ' 삭제'} onClick={() => {
        if (confirm(id + ' 멤버를 삭제하고 팀 배정을 해제할까요?')) {
          report('')
          if (selected === id) select('')
          change(ids.filter(x => x !== id))
        }
      }}>삭제</button>
    </div>
      {selected === id && <Profile id={id} version={version} />}
    </section>)}
  </article>
}

function Profile({ id, version }: { id: string, version: string }) {
  const [profile, set] = useState<{id:string, icon:number, level:number, ranked:string}>()
  const [error, fail] = useState('')
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/profile', { method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({ id, details:true }), signal:controller.signal })
      .then(async res => {
        if (!res.ok) throw new Error(res.status === 404 ? 'KR 계정을 찾지 못했습니다.' :
          res.status === 429 ? '잠시 후 다시 조회하세요.' :
          res.status === 503 ? '서버에서 Riot 조회가 꺼져 있습니다.' : '프로필 조회 실패')
        const result = await res.json()
        if (!controller.signal.aborted) set(result)
      }).catch(e => { if (!controller.signal.aborted) fail(e.message) })
    return () => controller.abort()
  }, [id, attempt])
  return <div className="member-info" role="status">
    {profile ? <>
      {version && <img width="52" height="52" alt="" src={`https://ddragon.leagueoflegends.com/cdn/${version}/img/profileicon/${profile.icon}.png`} />}
      <div><b>{profile.id}</b> · KR · 레벨 {profile.level}<small>솔로 랭크 · {profile.ranked}</small></div>
    </> : error ? <>{error}<button onClick={() => { fail(''); retry(attempt+1) }}>다시 조회</button></> : 'KR 프로필 조회 중…'}
  </div>
}
