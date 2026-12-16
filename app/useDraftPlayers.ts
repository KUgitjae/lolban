import { useEffect, useMemo, useState } from 'react'
import { useProfiles } from './Members'
import { profileFor, type Form } from '../lib/personal'
import type { Champ } from '../lib/search'
import type { Data } from '../lib/stats'

export function useDraftPlayers(enabled: boolean, slots: string[], side: string, list: Champ[], data: Data) {
  const ids = useMemo(() => enabled
    ? (side === 'B' ? [...slots.slice(5), ...slots.slice(0,5)] : slots).filter(Boolean)
    : [], [enabled, slots, side])
  const { results, refresh } = useProfiles(ids, '')
  const [forms, setForms] = useState(new Map<string, Form | null>())
  const [readyAt, schedule] = useState(0)
  const loaded = ids.filter(id => results.get(id)?.profile)
  const failed = ids.filter(id => results.get(id)?.error || forms.get(id) === null)
  // Fetch the lighter profile for every assigned player before loading match histories.
  const own = side === 'B' ? slots.slice(0,5) : slots.slice(5)
  const next = enabled ? [...own,...loaded].find(id => id && results.get(id)?.profile && !forms.has(id)) : undefined
  useEffect(() => {
    if (!next) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      let games: Form | null = null
      try {
        const res = await fetch('/api/form', {method:'POST', signal:controller.signal,
          headers:{'Content-Type':'application/json'}, body:JSON.stringify({id:next})})
        if (res.ok) games = (await res.json()).games
      } catch { /* Keep mastery and rank available if match history fails. */ }
      if (controller.signal.aborted) return
      schedule(Date.now() + 10500)
      setForms(prev => new Map(prev).set(next, games))
    }, Math.max(0, readyAt - Date.now()))
    return () => {clearTimeout(timer); controller.abort()}
  }, [next, readyAt])

  const roster = useMemo(() => new Map(list.map(c => [Number(c.key),c])), [list])
  const players = useMemo(() => slots.map((id,i) =>
    profileFor(id, i % 5, results.get(id)?.profile, forms.get(id) || [], roster, data)
  ), [slots, results, forms, roster, data])
  function retry() {
    for (const id of failed) if (results.get(id)?.error) refresh(id)
    setForms(prev => new Map([...prev].filter(([,form]) => form !== null)))
  }
  const count = loaded.filter(id => forms.get(id)?.length).length
  const pending = ids.some(id => !results.has(id) || (results.get(id)?.profile && !forms.has(id)))
  const status = ids.length ? `프로필 ${loaded.length}/${ids.length}명 · 최근 경기 ${count}명${pending ? ' · 분석 중…' : ''}` : ''
  return {players, status, failed, retry, results, forms, roster}
}
