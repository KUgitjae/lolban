import { useEffect, useId, useState } from 'react'

type Profile = { id: string, icon?: number, level?: number, source: string }
type Props = {
  value: string, change: (id: string) => void, label: string, ids: string[],
  version: string, disabled?: boolean
}
const fold = (s: string) => s.normalize().toLowerCase().replace(/\s/g, '')

export default function RiotInput({ value, change, label, ids, version, disabled }: Props) {
  const list = useId()
  const [open, show] = useState(false)
  const [active, select] = useState(-1)
  const [recent, remember] = useState<string[]>([])
  const [remote, update] = useState<Profile>()
  const [message, report] = useState('')
  const [composing, compose] = useState(false)
  const query = value.trim().normalize()
  const key = fold(query)
  const target = query.includes('#') ? query : query + '#KR1'

  useEffect(() => {
    if (!open) return
    try {
      const saved = JSON.parse(localStorage.getItem('lolban-scout-ids') || '[]')
      if (Array.isArray(saved)) remember(saved.filter(x => typeof x === 'string'))
    } catch { remember([]) }
  }, [open])

  useEffect(() => {
    report('')
    update(undefined)
    if (!open || composing || !/^[\p{L}\p{N}][\p{L}\p{N} ]{1,29}#[\p{L}\p{N}]{2,10}$/u.test(target)) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      report('Riot 조회 중…')
      try {
        const res = await fetch('/api/profile', { method: 'POST', signal: controller.signal,
          headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: target }) })
        const data = await res.json()
        if (controller.signal.aborted) return
        if (res.ok) {
          select(-1); update({ ...data, source: 'KR' })
          report('')
        } else report(res.status === 404 ? '일치하는 KR 계정 없음 · 태그를 확인하세요' :
          res.status === 429 ? '조회 제한 · 잠시 후 다시 입력하세요' : '실시간 조회 불가 · 저장된 ID만 검색합니다')
      } catch { if (!controller.signal.aborted) report('실시간 조회 실패') }
    }, 550)
    return () => { clearTimeout(timer); controller.abort() }
  }, [target, value, open, composing])

  const options = new Map<string, Profile>()
  for (const id of [...ids, ...recent]) {
    if (fold(id).includes(key)) options.set(fold(id), { id, source: ids.includes(id) ? '저장된 멤버' : '최근 조회' })
  }
  if (remote) options.set(fold(remote.id), remote)
  const rank = (item: Profile) => item === remote ? -1 : fold(item.id).indexOf(key)
  const rows = [...options.values()].sort((a,b) => rank(a) - rank(b)).slice(0, 5)
  const visible = open && !!(query || rows.length)
  function close() { show(false); select(-1) }
  function pick(id: string) { change(id); close() }

  return <div className="riot-box">
    <input name="id" required autoComplete="off" disabled={disabled} value={value}
      aria-label={label} placeholder={label + ' · 이름#태그'} role="combobox" aria-autocomplete="list"
      aria-expanded={visible} aria-controls={visible ? list : undefined}
      aria-activedescendant={visible && rows[active] ? list + active : undefined}
      onFocus={() => show(true)} onBlur={close} onClick={() => show(true)}
      onCompositionStart={() => compose(true)} onCompositionEnd={() => compose(false)}
      onChange={e => { change(e.target.value); show(true); select(-1); update(undefined) }}
      onKeyDown={e => {
        if (e.nativeEvent.isComposing) return
        if (e.key === 'Escape') close()
        if (rows.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
          e.preventDefault()
          show(true)
          select(e.key === 'ArrowDown' ? (active + 1) % rows.length : active <= 0 ? rows.length - 1 : active - 1)
        }
        if (visible && e.key === 'Enter' && rows[active]) {
          e.preventDefault()
          pick(rows[active].id)
        }
      }} />
    {visible && <div className="riot-menu">
      <small>소환사 프로필 · 태그 생략 시 #KR1 조회</small>
      <div id={list} role="listbox" aria-label="Riot ID 후보">
        {rows.map((item, i) => {
          const [name, tag] = item.id.split('#')
          const match = name.toLowerCase().indexOf(query.toLowerCase().split('#')[0])
          const end = match + query.split('#')[0].length
          return <button key={item.id} id={list + i} type="button" tabIndex={-1} role="option" aria-selected={active === i}
            onMouseDown={e => e.preventDefault()} onClick={() => pick(item.id)}>
            {version && item.icon != null ? <img alt="" src={`https://ddragon.leagueoflegends.com/cdn/${version}/img/profileicon/${item.icon}.png`} /> : <i>{name[0]}</i>}
            <span>{match < 0 ? name : <>{name.slice(0,match)}<mark>{name.slice(match,end)}</mark>{name.slice(end)}</>}
              <em> #{tag}</em><small>{item.level != null ? '레벨 ' + item.level : item.source}</small></span>
          </button>
        })}
      </div>
      {(message || !rows.length) && <small role="status">{message || '저장된 후보 없음 · 이름#태그로 직접 입력'}</small>}
    </div>}
  </div>
}
