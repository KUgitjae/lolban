import RiotInput from './RiotInput'
import { useEffect, useState } from 'react'
import { roles } from '../lib/config'
import { recommend, type Pro } from '../lib/engine'
import type { Data } from '../lib/stats'
import type { Champ } from '../lib/search'
type Row = { id: string, win: boolean, k: number, d: number, a: number, cs: number }
export default function Scout({ list, data, pro, members, version }: { members: string[], version: string, list: Champ[], data: Data, pro: Pro }) {
  const [rows, set] = useState<Row[][]>([]), [role, line] = useState(2), [msg, say] = useState('')
  const [saved,remember]=useState<string[]>([]),[fields,fill]=useState(['',''])
  const store='lolban-scout-ids'
  useEffect(()=>{try{
    const values=JSON.parse(localStorage.getItem(store)||'[]')
    if(Array.isArray(values)&&values.every(x=>typeof x==='string')){remember(values);fill([values[0]||'',''])}
  }catch{say('저장된 ID를 읽을 수 없습니다.')}},[])
  function persist(values:string[]){
    try{localStorage.setItem(store,JSON.stringify(values));remember(values)}
    catch{say('저장 권한을 확인하세요.')}
  }
  const name = (id: string) => list.find(c => c.id === id)?.name || id
  const freq = (arr: Row[]) => [...new Set(arr.map(x => x.id))].sort((a, b) => arr.filter(x => x.id === b).length - arr.filter(x => x.id === a).length)
  const foe = rows[1] && freq(rows[1])[0]
  const practice = foe ? recommend(list, data, pro, [foe], [], [{ id: foe, role }], [], [], false, role) : []
  return <article><h2>맞라이너 분석</h2><p>KR 최근 솔로랭크 10경기 중 같은 포지션만 비교합니다.</p>
    <form className="flex gap-2 flex-wrap" onSubmit={async e => {
      e.preventDefault()
      const ids = fields.map(x=>x.trim())
      set([]); say('조회 중…')
      try {
        const res = await fetch('/api/scout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids, role }) })
        const v = await res.json()
        if (v.rows) {
          persist([...new Set([...ids,...saved])].slice(0,12))
          try { sessionStorage.setItem('lolban-players', JSON.stringify(v.players || [])) } catch {}
        }
        set(v.rows || []); say(v.error || '')
      } catch { say('서버 연결 실패') }
    }}>
      {['나', '맞라이너'].map((x,i) => <RiotInput key={x} label={x} version={version} ids={members} value={fields[i]}
        change={id => { fill(fields.map((s,j) => i===j ? id : s)); set([]) }} disabled={msg === '조회 중…'} />)}
      <select aria-label="분석 라인" value={role} disabled={msg === '조회 중…'} onChange={e => { line(+e.target.value); set([]) }}>{roles.map((r, i) => <option key={r} value={i}>{r}</option>)}</select>
      <button disabled={msg === '조회 중…'}>비교하기</button></form>
    <p>조회에 성공한 ID 12개를 이 브라우저에 저장하고, 최근 분석 경기 참가자 ID는 이 탭에서 자동완성에 사용합니다.</p>
    {saved.length>0&&<button onClick={()=>{persist([]);sessionStorage.removeItem('lolban-players');fill(['','']);set([])}}>저장 ID 지우기</button>}<p>{msg}</p>
    {rows.map((arr, i) => <section key={i}><h3>{i ? '상대' : '나'} · {arr.length}경기</h3>{freq(arr).map(id => {
      const x = arr.filter(a => a.id === id)
      const avg = (k: 'k' | 'd' | 'a' | 'cs') => (x.reduce((s, t) => s + t[k], 0) / x.length).toFixed(1)
      return <p key={id}>{name(id)} · {x.length}전 {x.filter(a => a.win).length}승 · 평균 K/D/A {avg('k')}/{avg('d')}/{avg('a')} · 분당 CS {avg('cs')}</p>
    })}</section>)}
    {foe && <><h3>{name(foe)} 상대 연습 후보</h3>{practice.length ? practice.map(x => <p key={x.id}>{name(x.id)} · {rows[0].some(a => a.id === x.id) ? '복습' : '최근 기록 없음'} · {x.reasons.join(' / ')}</p>) : <p>상성 통계가 없습니다. 통계 수집 후 확인하세요.</p>}</>}
  </article>
}
