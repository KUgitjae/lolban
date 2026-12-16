import { suits } from './tactics.ts'
import type { Champ } from './search.ts'
import type { Data } from './stats.ts'

export type Account = {
  level: number, icon: number, ranked: string, tier?: string,
  mains: { championId: number, championLevel: number, championPoints: number }[] | null
}
export type Form = { championId: number, role: number, win: boolean }[]
export type Profile = {
  name: string, pools: Record<string, number>, tier?: string,
  mastery?: Record<string, number>, evidence?: Record<string, string>, recent?: Record<string, number>
}
const tiers = ['IRON','BRONZE','SILVER','GOLD','PLATINUM','EMERALD','DIAMOND','MASTER','GRANDMASTER','CHALLENGER']

// A rank difference only scales a known main, never all five roles or an unknown pick.
export function pressure(player?: Profile, opponent?: Profile) {
  const a = tiers.indexOf(player?.tier || ''), b = tiers.indexOf(opponent?.tier || '')
  return a < 0 || b < 0 ? 0 : Math.max(-3, Math.min(3, a - b))
}

export function profileFor(name: string, role: number, account: Account | undefined,
  games: Form, roster: Map<number, Champ>, data: Data): Profile | undefined {
  if (!name || (!account && !games.length)) return
  const pools: Record<string, number> = {}, evidence: Record<string, string> = {}, recent: Record<string, number> = {}
  const mastery: Record<string, number> = {}
  const mains = account?.mains || []
  const laneGames = games.filter(g => g.role === role)
  const ids = new Set([...mains.map(m => m.championId), ...laneGames.map(g => g.championId)])
  for (const id of ids) {
    const c = roster.get(id)
    if (!c) continue
    const key = c.id + ':' + role
    const played = laneGames.filter(g => g.championId === id)
    if (!played.length && !suits(c.id,role) && !(data.base?.[key]?.n >= 30)) continue
    const main = mains.find(m => m.championId === id)
    const notes: string[] = []
    if (main) {
      // Log scaling keeps very old accounts from dominating the score.
      const points = Math.log1p(main.championPoints / 10000) / Math.log(31)
      const familiarity = .6 * Math.min(1, points) + .4 * Math.min(1, main.championLevel / 10)
      mastery[key] = familiarity
      pools[key] = familiarity >= .8 ? 5 : familiarity >= .45 ? 4 : 3
      notes.push('숙련도 Lv.' + main.championLevel + ' · ' + main.championPoints.toLocaleString('ko-KR') + '점')
    }
    if (played.length) {
      const wins = played.filter(g => g.win).length
      const adjusted = (wins + 5) / (played.length + 10)
      recent[key] = Math.min(6, played.length * 2) + (adjusted - .5) * 15
      notes.push('최근 동일 라인 ' + wins + '승 ' + (played.length-wins) + '패')
    }
    evidence[key] = notes.join(' · ')
  }
  return { name, pools, mastery, tier: account?.tier, evidence, recent }
}

// Only rank players with champion-specific evidence in the open lane.
export function signature(player: Profile | undefined, key: string) {
  if (!player) return
  const level = player.pools[key] || 0
  const recent = player.recent?.[key] || 0
  if (level < 4 && recent < 4) return
  const rank = tiers.indexOf(player.tier || '')
  const mastery = player.mastery?.[key] ?? (level === 5 ? 1 : level === 4 ? .65 : 0)
  const power = 48 + 27 * mastery + (rank < 0 ? 0 : rank * 2) + Math.min(7, recent)
  return { name:player.name, tier:player.tier, power,
    evidence:player.evidence?.[key] || (level >= 4 ? '숙련 ' + level + '/5' : '최근 반복 픽') }
}
