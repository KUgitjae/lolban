'use client'
import { useRef, useState } from 'react'
import { search, type Champ } from '../lib/search'
export function Portrait({ c, v }: { c?: Champ, v: string }) {
  return c ? <img alt="" width="60" height="60" src={'https://ddragon.leagueoflegends.com/cdn/' + v + '/img/champion/' + c.image.full} /> : <span>＋</span>
}
export default function Grid({ list, v, used, choose }: { list: Champ[], v: string, used: string[], choose: (id: string) => void }) {
  const [q, set] = useState('')
  const ref = useRef<HTMLInputElement>(null)
  const filtered = search(list, q)
  function pick(id: string) { choose(id); set(''); ref.current?.focus() }
  return <section className="gridbox">
    <input type="search" ref={ref} placeholder="챔피언 검색   ·   초성, 한글, 영문" aria-label="챔피언 검색" value={q} onChange={e => set(e.target.value)} onKeyDown={e => {
      if (e.nativeEvent.isComposing) return
      if (e.key === 'Escape') set('')
      const first = filtered.find(c => !used.includes(c.id))
      if (first && q && e.key === 'Enter') pick(first.id)
    }} />
    <div className="portraits" key={q}>{filtered.map(c => <button key={c.id} disabled={used.includes(c.id)} onClick={() => pick(c.id)}><Portrait c={c} v={v} />{c.name}</button>)}
      {!filtered.length && <p>검색 결과 없음</p>}</div></section>
}
