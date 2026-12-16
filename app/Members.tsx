import RiotInput from './RiotInput'
import { useState } from 'react'

export const riotId = /^[^#\r\n]{2,30}#[\p{L}\d]{2,10}$/u

export default function Members({ ids, change, version }: { version: string, ids: string[], change: (ids: string[]) => void }) {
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
    {ids.map(id => <div className="member-row" key={id}>
      <span>{id}</span>
      <button aria-label={id + ' 삭제'} onClick={() => {
        if (confirm(id + ' 멤버를 삭제하고 팀 배정을 해제할까요?')) {
          report('')
          change(ids.filter(x => x !== id))
        }
      }}>삭제</button>
    </div>)}
  </article>
}
