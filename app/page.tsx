'use client'
import Home from './Home'
import { coverage, suits, infer } from '../lib/tactics'

import { useEffect, useMemo, useState } from 'react'
import { roles, presets, sequence } from '../lib/config'
import { initial, move, order, team, valid, type Draft } from '../lib/draft'
import { recommend, confidence, smooth, type Pro, type Profile } from '../lib/engine'
import type { Data } from '../lib/stats'
import Grid, { Portrait } from './Grid'
import { useRoster } from './roster'
import Scout from './Scout'

const empty = { draft: initial, members: [] as Profile[], slots: Array(10).fill(-1) as number[], games: [] as { date: string, win: boolean, draft: Draft }[] }
const key = 'lolban-v1'
export default function Page() {
  const { list, v, error } = useRoster()
  const [state, save] = useState(empty), [ready, init] = useState(false), [tab, open] = useState(-1)
  const [status,report]=useState('Riot 연결 확인 중…')
  const [live,recent]=useState<Data>()
  const [data, stats] = useState<Data>({} as Data), [pro, pros] = useState<Pro>({})
  const [member, edit] = useState(0), [role, line] = useState(0), [lvl, level] = useState(5), [focus, target] = useState(-1)
  const [warning, warn] = useState(''), [custom, write] = useState('')
  const { draft: d, members, slots, games } = state
  const seq = order(d), turn = seq[d.history.length], mine = turn?.toUpperCase() === d.side, ban = turn === turn?.toLowerCase()
  const name = (id: string) => list.find(c => c.id === id)?.name || id
  const champ = (id?: string) => list.find(c => c.id === id)
  const assigned = (s: string) => slots.slice(s === 'B' ? 0 : 5, s === 'B' ? 5 : 10).map(i => members[i])
  function update(draft: Draft) { save({ ...state, draft }); target(-1) }
  function undo() { update(move(d, '')) }
  useEffect(() => {
    try {
      const prev = JSON.parse(localStorage.getItem(key) || 'null')
      if (prev && valid(prev.draft) && Array.isArray(prev.members) && Array.isArray(prev.games) && prev.slots?.length === 10) { save(prev); write(prev.draft.custom) }
      else write(initial.custom)
    } catch { warn('저장된 상태를 읽을 수 없습니다.') }
    init(true)
    fetch('/api/trends').then(r=>r.json()).then(x=>{
      report(x.status+(x.time?' · '+new Date(x.time).toLocaleTimeString('ko',{hour:'2-digit',minute:'2-digit'}):''))
      if(x.data?.games)recent(x.data)
    }).catch(()=>report('연결 상태 확인 실패'))
    Promise.all(['stats', 'pro'].map(f => fetch('/' + f + '.json').then(r => r.json()))).then(([a, b]) => { stats(a); pros(b) }).catch(() => warn('통계 파일 로딩 실패'))
  }, [])
  useEffect(() => { if (ready) try { localStorage.setItem(key, JSON.stringify(state)) } catch { warn('브라우저 저장 실패') } }, [state, ready])
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if (!tab && e.ctrlKey && e.key.toLowerCase() === 'z' && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); save(s => ({ ...s, draft: move(s.draft, '') })) }
    }
    window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler)
  }, [tab])
  const used = d.history.map(x => x.id)
  const other = d.side === 'B' ? 'R' : 'B'
  const rec = useMemo(() => tab===0 && mine ? recommend(list, data, pro, used, team(d, d.side), team(d, other), assigned(d.side), assigned(other), ban, focus,live) : [], [list, data, pro, state, focus,live,tab])
  function configure(change: Partial<Draft>) {
    const next = { ...d, ...change, history: [] }
    if (!order(next)) return alert('각 팀 밴 수와 5픽을 확인하세요.')
    if (!used.length || confirm('현재 드래프트를 초기화할까요?')) { write(next.custom); update(next) }
  }
  function choose(id: string) {
    const next = move(d, id)
    if (mine && !ban && focus >= 0 && next !== d && !team(d, d.side).some(p => p.role === focus)) {
      next.history[next.history.length - 1].role = focus
    }
    update(next)
  }
  function panel(side: string) {
    const players = assigned(side), picks = team(d, side), bans = team(d, side.toLowerCase())
    return <aside className={side} key={side}><h2>{side === 'B' ? '블루' : '레드'} 팀 <small>{side === d.side ? '우리' : '상대'}</small></h2>
      <div className="bans">{Array.from({ length: d.n }, (_, i) => <div key={i} title={bans[i] && name(bans[i].id)} className={turn === side.toLowerCase() && i === bans.length ? 'active' : ''}><Portrait c={champ(bans[i]?.id)} v={v} /></div>)}</div>
      {roles.map((r, i) => <select key={r} aria-label={side + r} value={slots[i + (side === 'B' ? 0 : 5)]} onChange={e => {
        const a = [...slots]; a[i + (side === 'B' ? 0 : 5)] = +e.target.value; save({ ...state, slots: a })
      }}><option value={-1}>{r} · 자동 분석</option>{members.map((m, j) => <option key={j} value={j} disabled={slots.includes(j) && players[i] !== m}>{r} · {m.name}</option>)}</select>)}
      {roles.map((_, i) => {
        const p = picks[i]
        return <div key={i} className={'slot ' + (turn === side && i === picks.length ? 'active' : '')}><Portrait c={champ(p?.id)} v={v} />
          {p ? <div>{name(p.id)}<select aria-label={name(p.id) + ' 포지션'} value={p.role} onChange={e => update({ ...d, history: d.history.map(x => x === p ? { ...x, role: +e.target.value } : x) })}><option value={-1}>미확정</option>{roles.map((r, j) => <option key={r} value={j} disabled={picks.some(x => x !== p && x.role === j)}>{r}</option>)}</select></div> : <span>픽 {i + 1}</span>}</div>
      })}</aside>
  }
  const m = members[member]
  function pool(id: string, n: number) {
    const pools = { ...m.pools }, k = id + ':' + role
    if (n) pools[k] = n; else delete pools[k]
    save({ ...state, members: members.map(x => x === m ? { ...m, pools } : x) })
  }
  function teamRate(side: string) {
    const picks = infer(team(d, side),data)
    const rates = picks.map(p => data.base?.[p.id + ':' + p.role])
    if (rates.length !== 5 || rates.some(s => !s || s.n < 100)) return null
    return rates.reduce((sum, s) => sum + smooth(s, .5, 200), 0) / 5
  }
  function summary(side: string) {
    const picks = infer(team(d, side),data)
    const rows = picks.map(p => data.base?.[p.id + ':' + p.role]).filter(Boolean)
    const a = teamRate(side), b = teamRate(side === 'B' ? 'R' : 'B')
    const indicator = a === null || b === null ? '조합 지표 표본 부족' : '조합 참고 ' + (50 + 50 * (a - b)).toFixed(1) + '% (포지션 평균 비교)'
    const tags = picks.flatMap(p => champ(p.id)?.tags || [])
    const phase = (t: 'early' | 'late') => rows.reduce((sum, x) => sum + smooth(x[t]), 0) / (rows.length || 1)
    const plan = phase('early') > phase('late') ? '초반 교전 중심' : '후반 성장 중심'
    const threat = picks.filter(p => data.base?.[p.id + ':' + p.role]?.n >= 100).sort((a, b) => smooth(data.base[b.id + ':' + b.role]) - smooth(data.base[a.id + ':' + a.role]))[0]
    return [side === 'B' ? '블루 팀' : '레드 팀', indicator, picks.map(x => name(x.id)).join(' · '), ['Tank', 'Mage', 'Support'].map((t, i) => ['전방', '마법', '보호'][i] + (tags.includes(t) ? ' 후보 있음' : ' 부족')).join(' / '), rows.length === 5 ? plan + ' (경기 길이별 추정)' : '포지션 확정 및 통계 필요', threat ? '주의 · ' + name(threat.id) : ''].join('\n')
  }
  function image() {
    const canvas = document.createElement('canvas'); canvas.width = 1100; canvas.height = 760
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#0c1523'; ctx.fillRect(0, 0, 1100, 760)
    ctx.font = '26px sans-serif'
      ;['B', 'R'].forEach((s, i) => { ctx.fillStyle = i ? '#ff9299' : '#88ccff'; summary(s).split('\n').forEach((x, j) => ctx.fillText(x, 60, 90 + 320 * i + 52 * j, 980)) })
    const a = document.createElement('a'); a.href = canvas.toDataURL(); a.download = 'lolban.png'; a.click()
  }
  return <main><header><button className="logo" onClick={()=>open(-1)}>◈ LOL BAN</button><nav><button aria-pressed={tab===-1} onClick={()=>open(-1)}>홈</button>{['밴픽', '멤버 관리', '맞라이너 분석', '내전 기록'].map((t, i) => <button key={i} aria-pressed={tab === i} onClick={() => open(i)}>{t}</button>)}</nav><small>KR　{v}</small></header>
    {tab===-1&&<Home go={open} turn={used.length} members={members.length} games={games.length} data={data} live={live} status={status} list={list} v={v}/>}
    <div className="notice">{tab!==-1&&status} {warning} {error ? '챔피언 다운로드 실패 · 연결 후 새로고침' : !v ? '챔피언 불러오는 중…' : ''} {data.games ? data.source + ' · ' + data.patch + ' · 가중 ' + Math.round(data.games) + '전' : live?.games?'최근 KR '+live.games+'경기 · 소표본':'역할 기반 추천'}　{pro.games ? '프로 ' + pro.games + '경기' : '프로 자료 없음'} · 랭크 기반 추정은 내전과 다를 수 있습니다.</div>
    {tab === 0 && <>
      <div className="tools">
        <select aria-label="우리 진영" value={d.side} onChange={e => update({ ...d, side: e.target.value })}><option value="B">우리 블루</option><option value="R">우리 레드</option></select>
        <select aria-label="순서" value={d.mode} onChange={e => configure({ mode: +e.target.value, custom: sequence(0, d.n, false, '') })}>{presets.map((x, i) => <option key={i} value={i}>{x}</option>)}</select>
        <button onClick={() => configure({ n: 8 - d.n, custom: sequence(0, 8 - d.n, false, '') })}>{d.n}밴</button>
        <button onClick={() => configure({ red: !d.red })}>{d.red ? '레드' : '블루'} 선시작</button>
        <button disabled={!used.length} onClick={undo}>↶ 되돌리기</button><button onClick={() => configure({})}>초기화</button>
      </div>
      {d.mode === 2 && <div>소문자 밴 · 대문자 픽 · b 블루 / r 레드 (블루 시작 기준) <input aria-label="순서 입력" value={custom} onChange={e => write(e.target.value)} /><button onClick={() => configure({ custom })}>적용</button></div>}
      <section className="turn"><h1 aria-live="polite">{turn ? (mine ? '우리 팀' : '상대 팀') + (ban ? ' 밴' : ' 픽') + '  ' + (used.length + 1) + ' / ' + seq.length : '드래프트 완료'}</h1>
        <div className="track">{[...seq].map((s, i) => <i className={s.toUpperCase()} key={i} style={{ opacity: i <= used.length ? 1 : .24, height: i === used.length ? 12 : 5 }} />)}</div></section>
      <div className="analysis">{['B','R'].map(s=>{
 const picks=team(d,s)
 const tags=coverage(picks)
 const free=roles.filter((_,i)=>!infer(picks,data).some(p=>p.role===i))
 return <div key={s} className={s}><b>{s==='B'?'블루':'레드'}</b> {tags.join(' · ')||'역할 미확정'}<small>남은 라인 추정　{free.join(' / ')||'없음'}</small></div>
 })}</div><div className="board">{panel('B')}<div className="center">
        {turn ? <>{mine && <><div className="flex justify-between items-center"><h3>{ban ? '밴' : '픽'} 추천 TOP 10</h3>{!ban && <select aria-label="추천 라인" value={focus} onChange={e => target(+e.target.value)}><option value={-1}>전체 라인</option>{roles.map((r, i) => <option key={r} value={i}>{r}</option>)}</select>}</div>
          <div className="recs">{rec.map((x, i) => <button key={x.id} onClick={() => choose(x.id)}><Portrait c={champ(x.id)} v={v} /><b>{i + 1}. {name(x.id)} · {roles[x.r]} {x.score.toFixed(1)}점</b><small>{x.category} · 신뢰 {confidence(x.n)} ({x.n}전)</small>
            {x.estimate !== null && <small>추정 {x.estimate.toFixed(1)}% · 평균 대비 {x.delta! >= 0 ? '+' : ''}{x.delta?.toFixed(1)}%p</small>}
            {x.reasons.map((r, j) => <small key={j}>{r}</small>)}</button>)}
            {!rec.length && <p>이 라인의 후보가 없습니다. 전체 라인을 확인하세요.</p>}</div></>}
          <Grid list={focus < 0 || !mine || ban ? list : list.filter(c => suits(c.id,focus)||live?.base?.[c.id+':'+focus]?.n||data.base?.[c.id + ':' + focus]?.n >= 30 || assigned(d.side)[focus]?.pools[c.id + ':' + focus])} v={v} used={used} choose={choose} /></> : <article>
          {['B', 'R'].map(s => <p className="whitespace-pre-line" key={s}>{summary(s)}</p>)}
          <button onClick={image}>이미지 저장</button>
          {[true, false].map(win => <button key={String(win)} onClick={() => { save({ ...state, games: [{ date: new Date().toLocaleString('ko'), win, draft: d }, ...games] }); open(3) }}>{win ? '승리' : '패배'} 기록</button>)}</article>}
      </div>{panel('R')}</div></>}
    {tab === 1 && <article><h2>멤버 관리</h2><form onSubmit={e => {
      e.preventDefault(); const n = String(new FormData(e.currentTarget).get('nickname')).trim()
      if (!n || members.some(x => x.name === n)) return
      edit(members.length); save({ ...state, members: [...members, { name: n, pools: {} }] }); e.currentTarget.reset()
    }}><input required maxLength={35} name="nickname" placeholder="멤버 이름" /><button>추가</button></form>
      {m && <><div className="tools">{members.map((p, i) => <button key={i} aria-pressed={i === member} onClick={() => edit(i)}>{p.name}</button>)}</div>
        <div className="tools">{roles.map((r, i) => <button key={r} aria-pressed={role === i} onClick={() => line(i)}>{r}</button>)}
          <select value={lvl} aria-label="숙련도" onChange={e => level(+e.target.value)}>{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>숙련도 {n}/5</option>)}</select></div>
        <p>아래 챔피언을 선택해 등록하거나 변경하세요. 등록 항목을 누르면 삭제됩니다.</p>
        {Object.entries(m.pools).filter(([k]) => k.endsWith(':' + role)).map(([k, n]) => <button key={k} onClick={() => pool(k.split(':')[0], 0)}>{name(k.split(':')[0])} {n} ×</button>)}
        <Grid list={list} v={v} used={[]} choose={id => pool(id, lvl)} /></>}</article>}
    {tab === 2 && <Scout list={list} data={data} pro={pro} />}
    {tab === 3 && <article><h2>내전 기록 · {games.filter(g => g.win).length}승 {games.filter(g => !g.win).length}패</h2>{games.map((g, i) => <p key={i}>{g.date} · {g.win ? '승' : '패'} · 우리 {g.draft.side} · {g.draft.history.map(x => name(x.id)).join(' → ')}</p>)}</article>}
    <footer>{pro.sources?.map((url, i) => <a href={url} key={url}>경기 {i + 1}　</a>)}LOL BAN isn’t endorsed by Riot Games and doesn’t reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.</footer></main>
}
