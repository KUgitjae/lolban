import { lanes } from './config.ts'
export type Count = { n: number, w: number }
export type Stat = Count & { ad: number, ap: number, early: Count, late: Count }
export type Data = { collectedAt?: number, currentOnly?: boolean, games: number, patch: string, source: string, base: Record<string, Stat>, pairs: Record<string, Count>, bans: Record<string, number> }
export const fresh = (patch: string, source: string): Data => ({ games: 0, patch, source, base: {}, pairs: {}, bans: {} })
export type Player = { teamId: number, teamPosition: string, championName: string, win: boolean, physicalDamageDealtToChampions: number, magicDamageDealtToChampions: number }
export type Game = { gameVersion: string, gameDuration: number, queueId: number, participants: Player[], teams: { bans: { championId: number }[] }[] }
const zero = () => ({ w: 0, n: 0 })
const add = (c: Count, w: boolean) => { c.n++; c.w += Number(w) }
export function aggregate(d: Data, g: Game, names: Record<number, string>) {
  if (g.queueId !== 420 || g.gameDuration < 600 || g.gameVersion.split('.').slice(0, 2).join('.') !== d.patch) return
  const p = g.participants
  if (p.length !== 10 || p.some(a => !lanes.includes(a.teamPosition)) || new Set(p.map(a => a.teamId + a.teamPosition)).size !== 10) return
  d.games++
  for (const id of new Set(g.teams.flatMap(t => t.bans.map(b => names[b.championId])))) if (id) d.bans[id] = (d.bans[id] || 0) + 1
  const key = (a: Player) => a.championName + ':' + lanes.indexOf(a.teamPosition)
  for (const a of p) {
    const c = d.base[key(a)] ??= { ...zero(), ad: 0, ap: 0, early: zero(), late: zero() }
    add(c, a.win)
    c.ad += a.physicalDamageDealtToChampions
    c.ap += a.magicDamageDealtToChampions
    if (g.gameDuration < 1500) add(c.early, a.win)
    if (g.gameDuration >= 2100) add(c.late, a.win)
    for (const b of p) if (a !== b && (a.teamId === b.teamId || a.teamPosition === b.teamPosition)) {
      const pair = key(a) + (a.teamId === b.teamId ? '+' : '-') + key(b)
      add(d.pairs[pair] ??= zero(), a.win)
    }
  }
}
export function blend(a: Data, b: Data, k: number) {
  if (!k) return a
  const result = structuredClone(a)
  for (const [key, s] of Object.entries(b.base)) {
    const c = result.base[key] ??= { ...zero(), ad: 0, ap: 0, early: zero(), late: zero() }
    for (const f of ['ad', 'ap', 'n', 'w'] as const) c[f] += s[f] * k
    for (const t of ['early', 'late'] as const) for (const f of ['w', 'n'] as const) c[t][f] += s[t][f] * k
  }
  for (const [key, s] of Object.entries(b.pairs)) {
    const c = result.pairs[key] ??= zero()
    c.n += k * s.n; c.w += k * s.w
  }
  for (const [key, n] of Object.entries(b.bans)) result.bans[key] = (result.bans[key] || 0) + n * k
  result.games += b.games * k
  return result
}
