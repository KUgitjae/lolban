'use client'
import { seedMembers } from '../lib/members'
import Members, { riotId } from './Members'
import { useDraftPlayers } from './useDraftPlayers'
import LaneBoard, { draggablePick } from './LaneBoard'
import TeamReport from './TeamReport'
import { openTargets, laneOptions } from '../lib/counter'
import DraftRead from './DraftRead'
import Home from './Home'
import { coverage, suits, infer, openRoles } from '../lib/tactics'

import { useEffect, useMemo, useState } from 'react'
import { roles, presets, sequence } from '../lib/config'
import { initial, move, nextGame, lockedPicks, order, team, valid, swapColors, assignLane, type Draft } from '../lib/draft'
import { rankCandidates, recommend, currentMeta, confidence, smooth, type Pro } from '../lib/engine'
import type { Data } from '../lib/stats'
import Grid, { Portrait } from './Grid'
import { useRoster } from './roster'
import Scout from './Scout'

const empty = { draft: initial, members: seedMembers([]), seeded: true, slots: Array(10).fill('') as string[], games: [] as { date: string, win: boolean, draft: Draft }[] }
const key = 'lolban-v2'
export default function Page() {
  const { list, v, error } = useRoster()
  const [state, save] = useState(empty), [ready, init] = useState(false), [tab, open] = useState(-1)
  const [status,report]=useState('Riot 연결 확인 중…')
  const [live,recent]=useState<Data>()
  const [snapshot, stats] = useState<Data>({} as Data), [pro, pros] = useState<Pro>({})
  const hasMeta = currentMeta(snapshot, v)
  const data = useMemo(() => hasMeta ? snapshot : {} as Data, [snapshot, hasMeta])
  const [watch, inspect] = useState('')
  const [focus, target] = useState(-1)
  const [warning, warn] = useState(''), [custom, write] = useState('')
  const { draft: d, members, slots, games } = state
  const seq = order(d), turn = seq[d.history.length], mine = turn?.toUpperCase() === d.side, ban = turn === turn?.toLowerCase()
  const name = (id: string) => list.find(c => c.id === id)?.name || id
  const champ = (id?: string) => list.find(c => c.id === id)
  const [future, setFuture] = useState<Draft['history']>([])
  function update(draft: Draft, remaining: Draft['history'] = []) {
    save({ ...state, draft })
    setFuture(remaining)
    target(-1)
  }
  function undo() {
    const last = d.history.at(-1)
    if (last) update(move(d, ''), [last,...future])
  }
  function redo() {
    if (future.length) update({...d,history:[...d.history,future[0]]},future.slice(1))
  }
  useEffect(() => {
    try {
      const prev = JSON.parse(localStorage.getItem(key) ?? localStorage.getItem('lolban-v1') ?? 'null')
      // Older custom orders could start red. Mirror the colors without dropping saved picks.
      if (prev?.draft?.mode === 2 && /^\s*[rR]/.test(prev.draft.custom)) {
        prev.draft.custom = prev.draft.custom.replace(/[brBR]/g, (x: string) => 'rbRB'['brBR'.indexOf(x)])
        prev.draft.red = !prev.draft.red
      }
      if (prev && valid(prev.draft) && Array.isArray(prev.members) && Array.isArray(prev.games) && Array.isArray(prev.slots) && prev.slots.length === 10) {
        // Older saves referenced profiles by index. Keep only usable Riot IDs.
        const names = prev.members.map((m: string | { name: string }) => typeof m === 'string' ? m : m?.name)
        const ids = new Map<string, string>()
        for (const id of names) if (typeof id === 'string' && riotId.test(id)) ids.set(id.toLowerCase(), id)
        const assigned = new Set<string>()
        const slots = prev.slots.map((slot: string | number) => {
          const id = typeof slot === 'number' ? names[slot] : slot
          const member = typeof id === 'string' && ids.get(id.toLowerCase())
          if (!member || assigned.has(member)) return ''
          assigned.add(member)
          return member
        })
        if (prev.draft.red && prev.draft.history.length) {
          prev.draft.side = prev.draft.side === 'B' ? 'R' : 'B'
          slots.push(...slots.splice(0,5))
          warn('이전 밴픽의 팀별 픽을 보존하기 위해 선시작 팀을 블루로 복원했습니다.')
        }
        delete prev.draft.red
        save({ ...prev, members: seedMembers([...ids.values()], prev.seeded === true), seeded: true, slots })
        write(prev.draft.custom)
      }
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
      if (tab || !(e.ctrlKey || e.metaKey) || e.target instanceof HTMLInputElement) return
      const key = e.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      e.preventDefault()
      if (key === 'y' || e.shiftKey) redo()
      else undo()
    }
    window.addEventListener('keydown', handler); return () => window.removeEventListener('keydown', handler)
  }, [tab,state,future])
  const series = d.series || []
  const locked = lockedPicks(d)
  const used = [...locked,...d.history.map(x=>x.id)]
  const other = d.side === 'B' ? 'R' : 'B'
  const sides = [d.side, other]
  const lineups = { B: infer(team(d,'B'), data), R: infer(team(d,'R'), data) }
  const lineup = (side: string) => side === 'B' ? lineups.B : lineups.R
  const remaining = (side: string) => openRoles(lineup(side))
  const availableRoles = remaining(ban ? other : d.side)
  const selectedRole = availableRoles.includes(focus) ? focus : -1
  const personal = useDraftPlayers(tab === 0, slots, d.side, list, data)
  const players = (side: string) => side === 'B' ? personal.players.slice(0,5) : personal.players.slice(5)
  const rec = useMemo(() => tab===0 && mine ? recommend(list, data, pro, used, team(d, d.side), team(d, other), players(d.side), players(other), ban, selectedRole,hasMeta ? undefined : live) : [], [list, data, pro, state, selectedRole,live,tab,personal.players])
  const targets = openTargets(lineup(other), lineup(d.side))
  const watched = targets.find(p => p.id === watch) ?? targets[0]
  const options = useMemo(() => {
    if (tab !== 0 || team(d,d.side).length === 5) return []
    const ranked = rankCandidates(list,data,pro,used,team(d,d.side),team(d,other),
      players(d.side),players(other),false,-1,hasMeta ? undefined : live)
    return laneOptions(ranked,lineup(other),list)
  }, [tab,d,list,data,pro,personal.players,live,hasMeta])
  const counters = watched ? options[watched.role] || [] : []
  function explain(x: ReturnType<typeof recommend>[number]) {
    const rival = lineup(other).find(p => p.role === x.r)
    if (x.target) return ban
      ? `상대 ${roles[x.r]} ${x.target.name}(${x.target.rankLabel})의 주력입니다. ${x.target.evidence}.`
      : `상대 ${roles[x.r]} ${x.target.name}의 주력을 먼저 확보하면 상대 선택지도 줄어듭니다.`
    if (!ban && rival && x.duel) return `${name(rival.id)} 상대 ${x.duel.n}경기에서 보정 승률 ${(100*x.duel.rate).toFixed(1)}%. 두 챔피언의 기본 승률로 예상한 값보다 ${Math.abs(100*x.duel.lift).toFixed(1)}%p ${x.duel.lift >= 0 ? '높습니다' : '낮습니다'}.`
    if (x.personal) return x.reasons[1] + (ban ? ' · 상대가 익숙한 선택을 제한합니다.' : ' · 해당 라인에서 플레이 경험이 있는 선택입니다.')
    const context = ban ? '상대가 채울 수 있는 ' + roles[x.r] + ' 자리' :
      rival ? name(rival.id) + ' 상대 ' + roles[x.r] : '아직 상대가 공개하지 않은 ' + roles[x.r]
    return context + ' · ' + x.short + (x.tier ? ' · 현 패치 KR ' + x.tier + '티어' : '') +
      (rival && !ban ? ' · 직접 상성 표본이 부족해 조합과 역할을 참고했습니다.' : ' · ' + x.category)
  }
  function configure(change: Partial<Draft>) {
    const next = { ...d, ...change, history: [] }
    if (!order(next)) return alert('블루로 시작하고 각 팀 밴 수와 5픽을 확인하세요.')
    if (!d.history.length || confirm('현재 드래프트를 초기화할까요?')) { write(next.custom); update(next) }
  }
  function choose(id: string, role = selectedRole) {
    if (!ban && role >= 0 && !remaining(turn).includes(role)) return
    const next = move(d, id)
    if (!ban && role >= 0 && next !== d) {
      next.history[next.history.length - 1].role = role
    }
    if (!ban) inspect('')
    update(next)
  }
  function panel(side: string) {
    const picks = team(d, side), bans = team(d, side.toLowerCase())
    return <div className={'flank '+(side === d.side ? 'home-team' : 'away-team')} key={side}>
      <aside className={side}><h2>{side === 'B' ? '블루' : '레드'} 팀 <small>{side === d.side ? '우리' : '상대'}</small></h2>
      <div className="bans">{Array.from({ length: d.n }, (_, i) => <div key={i} title={bans[i] && name(bans[i].id)} className={turn === side.toLowerCase() && i === bans.length ? 'active' : ''}><Portrait c={champ(bans[i]?.id)} v={v} /></div>)}</div>
      {roles.map((_, i) => {
        const p = picks[i]
        const canRespond = side === other && turn && p && targets.some(x => x.id === p.id)
        return <div key={i} {...(p ? draggablePick(side,p.id) : {})} className={'slot ' + (turn === side && i === picks.length ? 'active' : '')}>
          {canRespond ? <button className="inspect" aria-pressed={p.id === watched?.id}
            aria-label={name(p.id) + ' 대응 보기'} onClick={() => inspect(p.id)}>
            <Portrait c={champ(p.id)} v={v} /><span>대응</span>
          </button> : <Portrait c={champ(p?.id)} v={v} />}
          {p ? <div>{name(p.id)}<select aria-label={name(p.id) + ' 포지션'} value={p.role} onChange={e => update({ ...d, history: d.history.map(x => x === p ? { ...x, role: +e.target.value } : x) })}><option value={-1}>{lineup(side)[i].role < 0 ? '미확정' : roles[lineup(side)[i].role] + ' 추정'}</option>{roles.map((r, j) => <option key={r} value={j} disabled={picks.some(x => x !== p && x.role === j)}>{r}</option>)}</select></div> : <span>픽 {i + 1}</span>}</div>
      })}
      <TeamReport own={side === d.side} ids={side === 'B' ? slots.slice(0,5) : slots.slice(5)}
        info={personal} data={data} opposite={lineup(side === other ? d.side : other)} version={v} picks={lineup(side)} used={used} name={name} />
      </aside>
      <LaneBoard trends={hasMeta ? data : live} used={used} members={members} slots={slots} setPlayer={(role,id) => {
        const index = (side === 'B' ? 0 : 5) + role
        const next = [...slots]
        const previous = id ? slots.indexOf(id) : -1
        if (previous >= 0) {
          if (Math.floor(previous/5) !== Math.floor(index/5)) return
          next[previous] = slots[index]
        }
        next[index] = id
        save({...state, slots:next})
      }} own={side === d.side} side={side} raw={picks} picks={lineup(side)} enemy={lineup(side===other?d.side:other)}
        assign={(id,r) => update(assignLane(d,side,lineup(side),id,r))} ids={side === 'B' ? slots.slice(0,5) : slots.slice(5)} info={personal}
        options={side === d.side ? options : []} list={list} version={v} canPick={turn === side} choose={choose}/>
    </div>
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
      sides.forEach((s, i) => { ctx.fillStyle = s === 'R' ? '#ff9299' : '#88ccff'; summary(s).split('\n').forEach((x, j) => ctx.fillText(x, 60, 90 + 320 * i + 52 * j, 980)) })
    const a = document.createElement('a'); a.href = canvas.toDataURL(); a.download = 'lolban.png'; a.click()
  }
  return <main className={tab === 0 ? 'draft' : ''}><header><button type="button" className="logo" aria-label="LOL BAN 홈으로" onClick={() => open(-1)}>◈ LOL BAN</button><small>KR　{v}</small></header>
    {tab===-1&&<Home go={open} turn={d.history.length || series.length} members={members.length} games={games.length}/>}
    <div className="notice" title={status}>{warning} {error ? '챔피언 다운로드 실패 · 연결 후 새로고침' : !v ? '챔피언 불러오는 중…' :
      hasMeta ? data.source + ' · 패치 ' + data.patch + ' · ' + data.games + '경기 · ' + new Date(data.collectedAt!).toLocaleDateString('ko-KR') + ' 집계 · 자체 티어'
      : '현 패치 300경기 이상 최신 집계 없음 · ' + (live?.games ? '최근 KR ' + live.games + '경기 참고' : '역할·조합 기반 추천')}
      {pro.games ? ' · 프로 ' + pro.games + '경기' : ''}
      {personal.status && <span className="personal-status"> · {personal.status}</span>}
      {!!personal.failed.length && <button className="retry-profile" title={personal.failed.join(', ')} onClick={personal.retry}>조회 실패 {personal.failed.length}명 · 재시도</button>}
    </div>
    {tab === 0 && <>
      <div className="tools">
        <button onClick={() => open(1)}>멤버 관리 · {members.length}명</button>
        <select aria-label="우리 진영" value={d.side} onChange={() => {
          if (d.history.length && !confirm('멤버는 팀을 따라 이동하고 진행된 밴픽은 기존 색상에 남습니다. 진영을 바꿀까요?')) return
          target(-1)
          save(s => ({ ...s, ...swapColors(s.draft, s.slots) }))
        }}><option value="B">우리 블루</option><option value="R">우리 레드</option></select>
        <select aria-label="순서" value={d.mode} onChange={e => configure({ mode: +e.target.value, custom: sequence(0, d.n, '') })}>{presets.map((x, i) => <option key={i} value={i}>{x}</option>)}</select>
        <button onClick={() => configure({ n: 8 - d.n, custom: sequence(0, 8 - d.n, '') })}>{d.n}밴</button>
        <small className="blue-first">블루 선시작</small>
        <button disabled={!d.history.length} onClick={undo}>↶ 되돌리기</button><button disabled={!future.length} onClick={redo}>↷ 다시 실행</button><button onClick={() => configure({})}>{series.length ? '이번 판 초기화' : '초기화'}</button>
        {!!series.length && <button onClick={()=>{
          if (confirm('이번 판과 피어리스 제외 목록을 초기화할까요?')) update({...d,history:[],series:[]})
        }}>새 시리즈</button>}
      </div>
      {d.mode === 2 && <div>소문자 밴 · 대문자 픽 · b 블루 / r 레드 (블루 시작 기준) <input aria-label="순서 입력" value={custom} onChange={e => write(e.target.value)} /><button onClick={() => configure({ custom })}>적용</button></div>}
      {!!series.length && <section className="fearless" key={series.length}>
        <strong>피어리스 · {series.length+1}세트</strong>
        {series.map((round,i)=><details key={i} open={i===series.length-1}>
          <summary>{i+1}세트 {i===series.length-1 ? '전판 픽' : '픽'}</summary>
          <div className="round-lanes">
            {[...roles,'미확정'].map((label,index)=>{
              const role = index===roles.length ? -1 : index
              const lane = (picks:Draft['history'])=>picks.filter(p=>p.role===role)
              const ours=lane(round.ours), theirs=lane(round.theirs)
              if (!ours.length && !theirs.length) return null
              return <div key={label}>
                <b>{label}</b>
                {[ours,theirs].map((picks,side)=><span key={side}>
                  {picks.map(p=><span key={p.id} role="img" aria-label={(side ? '상대 ' : '우리 ')+name(p.id)} title={name(p.id)}>
                    <Portrait c={champ(p.id)} v={v}/>
                  </span>)}
                </span>)}
              </div>
            })}
          </div>
        </details>)}
      </section>}
      <section className="turn"><h1 aria-live="polite">{turn ? (mine ? '우리 팀' : '상대 팀') + (ban ? ' 밴' : ' 픽') + '  ' + (d.history.length + 1) + ' / ' + seq.length : '드래프트 완료'}</h1>
        <div className="track">{[...seq].map((s, i) => <i className={s.toUpperCase()} key={i} style={{ opacity: i <= d.history.length ? 1 : .24, height: i === d.history.length ? 12 : 5 }} />)}</div></section>
      <div className="analysis">{sides.map(s=>{
 const picks=team(d,s)
 const tags=coverage(picks)
 const free=remaining(s).map(i=>roles[i])
 return <div key={s} className={s}><b>{s===d.side?'우리':'상대'} · {s==='B'?'블루':'레드'}</b> {tags.join(' · ')||'역할 미확정'}<small>남은 라인 추정　{free.join(' / ')||'없음'}</small></div>
 })}</div><div className="board">{panel(d.side)}<div className="center">
        <DraftRead draft={d} best={rec[0]} name={name} ours={remaining(d.side)} theirs={remaining(other)} />
        {turn && watched && <section className="responses">
          <div className="response-head"><b>선픽 대응</b>
            {targets.map(p => <button key={p.id} aria-pressed={watched.id === p.id} onClick={() => inspect(p.id)}>
              {roles[p.role]} · {name(p.id)}{team(d, other).find(x=>x.id===p.id)?.role === -1 ? ' (추정)' : ''}
            </button>)}
          </div>
          <div className="response-list">{counters.map(x => <button key={x.id} disabled={!mine || ban}
            onClick={() => choose(x.id, watched.role)} title={x.tactic || x.reason}>
            <Portrait c={x.champ} v={v} /><b>{x.champ.name}</b>
            <small>{x.reason}</small>
          </button>)}</div>
          <small>{!counters.length ? '해당 라인 후보가 없습니다. 상대 포지션을 확인하세요.' :
            (mine && !ban ? '누르면 ' + roles[watched.role] + ' 픽 확정' : '우리 픽 차례에 선택 가능') +
            ' · ' + (counters.some(x=>x.duel) ? '직접 상성 30전 이상만 보정 승률 표시' : '직접 상성 표본 부족 · 스킬과 조합 기반')}</small>
        </section>}
        {turn ? <>{mine && <><div className="flex justify-between items-center"><h3>{ban ? '밴' : '픽'} 추천 TOP 10</h3><select aria-label="추천 라인" value={selectedRole} onChange={e => target(+e.target.value)}>
            <option value={-1}>{ban ? '상대' : '우리'} 남은 라인</option>
            {availableRoles.map(i => <option key={i} value={i}>{roles[i]}</option>)}
          </select></div>
          <div className="ranking">{rec.map((x, i) => {
            const detail = [x.category, '신뢰 ' + confidence(x.n), ...x.reasons].join(' · ')
            return <button key={x.id} className={(i < 3 ? 'podium' : 'runner') + (x.target ? ' signature' : '')} title={detail}
              aria-label={`${i+1}위 ${name(x.id)} ${roles[x.r]} ${ban ? '밴' : '픽'} · ${x.short}`} onClick={() => choose(x.id, x.r)}>
              <span className="rank">{i+1}</span>
              {i < 3 && <Portrait c={champ(x.id)} v={v} />}
              <b>{name(x.id)}</b>
              <span className="lane">{roles[x.r]} {x.tier && <em>{x.tier}</em>}{x.personal && <span className="personal-star" aria-label="배정 멤버 주력">★</span>}</span>
              <span className="points">{x.score.toFixed(1)}</span>
              <span className="why">{x.short}</span>
            </button>
          })}</div>
          {rec.length > 0 && <div className="top-call">
            <b>종합 1위 선정 이유 · {name(rec[0].id)}</b>
            <span>{explain(rec[0])}</span>
            {ban && rec[0].target ? <small className="block">저격 우선순위 · 티어 → 숙련도 → 조합</small> : rec[0].tierReason && <small className="block">{rec[0].tierReason}</small>}
          </div>}
          {rec.length ? <details className="evidence"><summary>추천 근거 {rec.some(x => x.personal) && '· ★ 배정 멤버 주력'} · 점수는 승률이 아닙니다</summary>
            {rec.map(x => <p key={x.id}><b>{name(x.id)} · {roles[x.r]} · {x.score.toFixed(1)}점</b> {explain(x)}<br/>{x.reasons.join(' · ')}
              {x.estimate !== null && ' · 추정 ' + x.estimate.toFixed(1) + '%'}</p>)}
          </details> : <p>이 라인의 후보가 없습니다. 전체 라인을 확인하세요.</p>}</>}
          <Grid list={selectedRole < 0 || !mine ? list : list.filter(c => suits(c.id,selectedRole)||live?.base?.[c.id+':'+selectedRole]?.n||data.base?.[c.id + ':' + selectedRole]?.n >= 30)} v={v} used={used} choose={id => choose(id, mine ? selectedRole : -1)} /></> : <article>
          {sides.map(s => <p className="whitespace-pre-line" key={s}>{summary(s)}</p>)}
          <button className="next-game" onClick={()=>{ inspect(''); update(nextGame(d,data)) }}>다음 판 · 피어리스 →</button>
          <button onClick={image}>이미지 저장</button>
          {[true, false].map(win => <button key={String(win)} onClick={() => { save({ ...state, games: [{ date: new Date().toLocaleString('ko'), win, draft: d }, ...games] }); open(3) }}>{win ? '승리' : '패배'} 기록</button>)}</article>}
      </div>{panel(other)}</div></>}
    {tab === 1 && <><Members list={list} assignments={members.map(id => {
      const slot = slots.indexOf(id)
      if (slot < 0) return '현재 밴픽 미배정'
      const side = slot < 5 ? 'B' : 'R'
      const role = slot % 5
      const pick = lineup(side).find(p => p.role === role)
      return [side === d.side ? '우리' : '상대', side === 'B' ? '블루' : '레드', roles[role],
        pick ? name(pick.id) + (team(d, side).some(p => p.role === role) ? ' 확정' : ' 추정') : '픽 대기'].join(' · ')
    })} version={v} ids={members} change={ids => save({
      ...state, members: ids, slots: slots.map(id => ids.includes(id) ? id : '')
    })} /><div className="tools"><button onClick={() => open(0)}>밴픽으로</button></div></>}
    {tab === 2 && <Scout members={members} version={v} list={list} data={data} pro={pro} />}
    {tab === 3 && <article><h2>내전 기록 · {games.filter(g => g.win).length}승 {games.filter(g => !g.win).length}패</h2>{games.map((g, i) => <p key={i}>{g.date} · {g.win ? '승' : '패'} · 우리 {g.draft.side} · {g.draft.history.map(x => name(x.id)).join(' → ')}</p>)}</article>}
    {tab !== -1 && <div className="tools"><button onClick={() => open(-1)}>홈으로</button></div>}
    <footer>{pro.sources?.map((url, i) => <a href={url} key={url}>경기 {i + 1}　</a>)}LOL BAN isn’t endorsed by Riot Games and doesn’t reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.</footer></main>
}
