import { sequence } from './config.ts'
export type Pick = { id: string, role: number }
export const initial = { mode: 0, n: 5, red: false, side: 'B', custom: sequence(0, 5, false, ''), history: [] as Pick[] }
export type Draft = typeof initial
export const order = (d: Draft) => sequence(d.mode, d.n, d.red, d.custom)
export function team(d: Draft, s: string) {
  return d.history.filter((_, i) => order(d)[i] === s)
}
export function move(d: Draft, id: string): Draft {
  if (!id) return { ...d, history: d.history.slice(0, -1) }
  if (!order(d)[d.history.length] || d.history.some(x => x.id === id)) return d
  return { ...d, history: [...d.history, { id, role: -1 }] }
}
export function valid(d: Draft) {
  return !!order(d) && Array.isArray(d.history) && d.history.length <= order(d).length &&
    d.history.every((x, i) => typeof x.id === 'string' && x.id && d.history.findIndex(y => y.id === x.id) === i && Number.isInteger(x.role) && x.role >= -1 && x.role < 5)
}

// Saved slots are blue-first. Flip the color of every turn and both rosters together.
export function swapColors(draft: Draft, slots: string[]) {
  return {
    draft: { ...draft, side: draft.side === 'B' ? 'R' : 'B', red: !draft.red },
    slots: [...slots.slice(5), ...slots.slice(0, 5)]
  }
}
