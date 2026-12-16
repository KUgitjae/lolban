import { infer } from './tactics.ts'
import type { Data } from './stats.ts'
import { sequence } from './config.ts'
export type Pick = { id: string, role: number }
export type Round = { ours:Pick[], theirs:Pick[] }
export type Draft = { mode:number, n:number, side:string, custom:string, history:Pick[], series?:Round[] }
export const initial: Draft = { mode: 0, n: 5, side: 'B', custom: sequence(0, 5, ''), history: [] as Pick[] }
export function lockedPicks(d:Draft) {
  return (d.series || []).flatMap(round=>[...round.ours,...round.theirs].map(p=>p.id))
}
export function nextGame(d:Draft, data:Data):Draft {
  if (!order(d) || d.history.length !== order(d).length) return d
  const round = {
    ours:infer(team(d,d.side),data),
    theirs:infer(team(d,d.side==='B'?'R':'B'),data)
  }
  return {...d, history:[], series:[...(d.series || []),round]}
}
export const order = (d: Draft) => sequence(d.mode, d.n, d.custom)
export function team(d: Draft, s: string) {
  return d.history.filter((_, i) => order(d)[i] === s)
}
export function move(d: Draft, id: string): Draft {
  if (!id) return { ...d, history: d.history.slice(0, -1) }
  if (!order(d)[d.history.length] || lockedPicks(d).includes(id) || d.history.some(x => x.id === id)) return d
  return { ...d, history: [...d.history, { id, role: -1 }] }
}
export function valid(d: Draft) {
  if (d.series !== undefined) {
    if (!Array.isArray(d.series) || !d.series.every(round=>[round?.ours,round?.theirs].every(
      picks=>Array.isArray(picks) && picks.length===5 && picks.every(p=>typeof p?.id==='string' && p.id && Number.isInteger(p.role) && p.role>=-1 && p.role<5)
    ))) return false
    const locked = new Set(lockedPicks(d))
    if (locked.size !== d.series.length*10 || !Array.isArray(d.history) || d.history.some(p=>locked.has(p.id))) return false
  }
  return !!order(d) && Array.isArray(d.history) && d.history.length <= order(d).length &&
    d.history.every((x, i) => typeof x.id === 'string' && x.id && d.history.findIndex(y => y.id === x.id) === i && Number.isInteger(x.role) && x.role >= -1 && x.role < 5)
}

// Saved slots are blue-first. Rosters follow their owners, while draft turns follow the colors.
export function swapColors(draft: Draft, slots: string[]) {
  return {
    draft: { ...draft, side: draft.side === 'B' ? 'R' : 'B' },
    slots: [...slots.slice(5), ...slots.slice(0, 5)]
  }
}

// Swap from the displayed lane, even if that lane was inferred.
export function assignLane(d: Draft, side: string, displayed: Pick[], id: string, role: number): Draft {
  if (!['B','R'].includes(side) || !Number.isInteger(role) || role < 0 || role > 4) return d
  const picks = team(d, side)
  const source = displayed.find(p => p.id === id)
  if (!source || !picks.some(p => p.id === id)) return d
  const occupant = displayed.find(p => p.role === role)
  return { ...d, history: d.history.map(p => {
    if (p.id === id) return { ...p, role }
    if (p.id === occupant?.id && picks.includes(p)) return { ...p, role: source.role }
    return p
  }) }
}
