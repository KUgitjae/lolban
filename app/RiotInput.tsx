import { useEffect, useId, useState } from 'react'

import { fold, suggestions, type Candidate } from '../lib/suggestions'
type Props = {
  value: string, change: (id: string) => void, label: string, ids: string[],
  version: string, disabled?: boolean
}
export default function RiotInput({ value, change, label, ids, version, disabled }: Props) {
  const list = useId()
  const [open, show] = useState(false)
  const [active, select] = useState(-1)
  const [recent, remember] = useState<string[]>([])
  const [results, setResults] = useState<Candidate[]>([])
  const [scope, setScope] = useState('local')
  const [remote, update] = useState<Candidate>()
  const [message, report] = useState('')
  const [composing, compose] = useState(false)
  const query = value.trim().normalize()
  const [games, setGames] = useState<string[]>([])

  useEffect(() => {
    if (!open) return
    try {
      const games = JSON.parse(sessionStorage.getItem('lolban-players') || '[]')
      if (Array.isArray(games)) setGames(games.filter(x => typeof x === 'string'))
      const saved = JSON.parse(localStorage.getItem('lolban-scout-ids') || '[]')
      if (Array.isArray(saved)) remember(saved.filter(x => typeof x === 'string'))
    } catch { remember([]) }
  }, [open])

  useEffect(() => {
    report('')
    update(undefined)
    setResults([])
    if (!open || composing) return
    const name = query.split('#')[0].trim()
    const exact = /^[\p{L}\p{N}][\p{L}\p{N} ]{1,29}#[\p{L}\p{N}]{2,10}$/u.test(query)
    if (query.endsWith('#')) report('태그를 이어 입력하세요')
    if (!exact && !/^[\p{L}\p{N}][\p{L}\p{N} ]{1,29}$/u.test(name)) return
    report(exact ? 'Riot 조회 중…' : query.endsWith('#') ? '태그를 이어 입력하세요' : '소환사 검색 중…')
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(exact ? '/api/profile' : '/api/trends', { method: 'POST', signal: controller.signal,
          headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(exact ? { id: query } : { name }) })
        const data = await res.json()
        if (controller.signal.aborted) return
        if (!exact) {
          select(-1)
          setResults(data.candidates || [])
          setScope(data.scope)
          report(res.ok ? '' : '현재 저장 기록에서만 검색할 수 있습니다.')
        } else if (res.ok) {
          select(-1); update({ ...data, source: 'KR' })
          report('')
        } else report(res.status === 404 ? '해당 태그의 KR 계정 없음 · 다른 태그를 확인하세요' :
          res.status === 429 ? '조회 제한 · 잠시 후 다시 입력하세요' : '실시간 조회 불가 · 브라우저 기록에서 검색')
      } catch { if (!controller.signal.aborted) report(exact ? '프로필을 조회할 수 없습니다.' : '현재 저장 기록에서만 검색할 수 있습니다.') }
    }, exact ? 550 : 300)
    return () => { clearTimeout(timer); controller.abort() }
  }, [query, value, open, composing])

  const rows = suggestions(query, ids, recent, games, remote, results)
  const visible = open && !!(query || rows.length)
  function close() { show(false); select(-1) }
  function pick(id: string) { change(id); close() }

  return <div className="riot-box">
    <input name="id" required autoComplete="off" disabled={disabled} value={value}
      aria-label={label} placeholder={label + ' · 이름으로 검색'} role="combobox" aria-autocomplete="list"
      aria-expanded={visible} aria-controls={visible ? list : undefined}
      aria-activedescendant={visible && rows[active] ? list + active : undefined}
      onFocus={() => show(true)} onBlur={close} onClick={() => show(true)}
      onCompositionStart={() => compose(true)} onCompositionEnd={() => compose(false)}
      onChange={e => { change(e.target.value); show(true); select(-1); update(undefined); setResults([]) }}
      onKeyDown={e => {
        if (e.nativeEvent.isComposing) return
        if (e.key === 'Escape') close()
        if (rows.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
          e.preventDefault()
          show(true)
          select(e.key === 'ArrowDown' ? (active + 1) % rows.length : active <= 0 ? rows.length - 1 : active - 1)
        }
        if (visible && e.key === 'Enter' && !query.includes('#') && active < 0) {
          e.preventDefault()
          if (rows.length) select(0)
          return
        }
        if (visible && e.key === 'Enter' && rows[active]) {
          e.preventDefault()
          pick(rows[active].id)
        }
      }} />
    {visible && <div className="riot-menu">
      <small>소환사 프로필 <span>{scope === 'kr' ? 'KR 경기 참가자 · 저장 기록' : '멤버 · 최근 기록'}</span></small>
      <div id={list} role="listbox" aria-label="Riot ID 후보">
        {rows.map((item, i) => {
          const [name, tag] = item.id.split('#')
          const token = fold(query.split('#')[0])
          const start = fold(name).indexOf(token)
          const positions = Array.from(name.matchAll(/\S/gu), m => m.index)
          const match = positions[start]
          const end = positions[start + token.length - 1] + 1
          return <button key={item.id} id={list + i} type="button" tabIndex={-1} role="option" aria-selected={active === i}
            onMouseDown={e => e.preventDefault()} onClick={() => pick(item.id)}>
            {version && item.icon != null ? <img alt="" src={`https://ddragon.leagueoflegends.com/cdn/${version}/img/profileicon/${item.icon}.png`} /> : <i>{name[0]}</i>}
            <span>{match == null || !token ? name : <>{name.slice(0,match)}<mark>{name.slice(match,end)}</mark>{name.slice(end)}</>}
              <em> #{tag}</em><small>{item.rank || (item.level != null ? '레벨 ' + item.level : item.source)}</small></span>
          </button>
        })}
      </div>
      {(message || !rows.length) && <small role="status">{message || (query.length < 2 ? '이름을 두 글자 이상 입력하세요' : '기록에 없는 계정은 이름#태그로 입력하세요')}</small>}
      {query.length >= 2 && !query.includes('#') && <button type="button" className="add-tag"
        onMouseDown={e => e.preventDefault()} onClick={() => {
          change(query + '#')
          show(true)
          select(-1)
        }}>태그 직접 입력 · {query}#</button>}
    </div>}
  </div>
}
