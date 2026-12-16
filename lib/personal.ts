import { suits } from './tactics.ts'
import type { Champ } from './search.ts'
import type { Data } from './stats.ts'

export type Account = {
  level: number, icon: number, ranked: string, tier?: string,
  mains: { championId: number, championLevel: number, championPoints: number }[] | null
}
export type Form = { championId: number, role: number, win: boolean }[]
const classes: Record<string,string> = {Mage:'마법사',Tank:'탱커',Assassin:'암살자',Marksman:'원거리 딜러',Support:'서포터',Fighter:'전사'}
export type Profile = {
  division?:string, points?:Record<string,number>
  counts?:Record<string,number>
  style?: { tag:string, label:string, count:number, total:number }
  favorite?: { name:string, count:number }
  name: string, pools: Record<string, number>, tier?: string,
  mastery?: Record<string, number>, evidence?: Record<string, string>, recent?: Record<string, number>
}
const tiers = ['IRON','BRONZE','SILVER','GOLD','PLATINUM','EMERALD','DIAMOND','MASTER','GRANDMASTER','CHALLENGER']

// A rank difference only scales a known main, never all five roles or an unknown pick.
export function pressure(player?: Profile, opponent?: Profile) {
  const a = tiers.indexOf(player?.tier || ''), b = tiers.indexOf(opponent?.tier || '')
  return a < 0 || b < 0 ? 0 : Math.max(-3, Math.min(3, a - b))
}

// Absolute tier still matters when only the opposing roster is assigned.
export function laneThreat(enemy?: Profile, ally?: Profile) {
  const rank = tiers.indexOf(enemy?.tier || '')
  if (rank < 0) return 0
  return Math.min(14, rank + 2 * Math.max(0, pressure(enemy, ally)))
}

export function profileFor(name: string, role: number, account: Account | undefined,
  games: Form, roster: Map<number, Champ>, data: Data): Profile | undefined {
  if (!name || (!account && !games.length)) return
  const pools: Record<string, number> = {}, evidence: Record<string, string> = {}, recent: Record<string, number> = {}
  const counts: Record<string,number> = {}
  const pointsByLane: Record<string,number> = {}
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
      pointsByLane[key] = main.championPoints
      mastery[key] = familiarity
      pools[key] = familiarity >= .8 ? 5 : familiarity >= .45 ? 4 : 3
      notes.push('숙련도 Lv.' + main.championLevel + ' · ' + main.championPoints.toLocaleString('ko-KR') + '점')
    }
    if (played.length) {
      counts[key] = played.length
      const wins = played.filter(g => g.win).length
      const adjusted = (wins + 5) / (played.length + 10)
      recent[key] = Math.min(6, played.length * 2) + (adjusted - .5) * 15
      notes.push('최근 동일 라인 ' + wins + '승 ' + (played.length-wins) + '패')
    }
    evidence[key] = notes.join(' · ')
  }
  const played = laneGames.map(g=>roster.get(g.championId)).filter((c): c is Champ=>!!c)
  const tally = (keys:string[]) => {
    const counts = new Map<string,number>()
    for (const key of keys) counts.set(key,(counts.get(key)||0)+1)
    return [...counts].sort((a,b)=>b[1]-a[1])[0]
  }
  const top = tally(played.map(c=>c.name))
  const favorite = top && {name:top[0], count:top[1]}
  const common = tally(played.map(c=>c.tags[0]).filter(Boolean))
  const style = common && common[1]>=2 && common[1]>laneGames.length/2
    ? {tag:common[0],label:classes[common[0]] || common[0],count:common[1],total:laneGames.length} : undefined
  const division = account?.ranked.match(/^\S+ (IV|III|II|I)\b/)?.[1]
  return { name, pools, mastery, division, points:pointsByLane, counts, favorite, style, tier: account?.tier, evidence, recent }
}

// Only rank players with champion-specific evidence in the open lane.
export function signature(player: Profile | undefined, key: string, forBan = false) {
  if (!player) return
  const level = player.pools[key] || 0
  const recent = player.recent?.[key] || 0
  const laneMain = forBan && (level >= 3 || (player.counts?.[key] || 0) >= 2)
  if (!laneMain && level < 4 && recent < 4) return
  const rank = tiers.indexOf(player.tier || '')
  const mastery = player.mastery?.[key] ?? (level === 5 ? 1 : level === 4 ? .65 : 0)
  const power = 48 + 27 * mastery + (rank < 0 ? 0 : rank * 2) + Math.min(7, recent)
  const division = ['IV','III','II','I'].indexOf(player.division || '')
  const rankOrder = rank < 0 ? 0 : 1 + rank * 4 + Math.max(0,division)
  return { name:player.name, tier:player.tier, power, rankOrder, mastery,
    points:player.points?.[key] || 0, rankLabel:[player.tier,player.division].filter(Boolean).join(' ') || '미배치',
    evidence:player.evidence?.[key] || (level >= 4 ? '숙련 ' + level + '/5' : '최근 반복 픽') }
}

export function masteryTop(account?: Account) {
  return [...(account?.mains || [])].sort((a,b)=>b.championPoints-a.championPoints).slice(0,3)
}

// Frequency predicts selection independently of match outcomes and tactical value.
export function likelyPicks(player:Profile | undefined, role:number, used:string[], list:Champ[]=[], data?:Data) {
  const candidates = new Set(Object.keys(player?.evidence || {}).filter(k=>k.endsWith(':'+role)).map(k=>k.split(':')[0]))
  for (const c of list) {
    const n = data?.base?.[c.id+':'+role]?.n || 0
    if (n >= 3 && (suits(c.id,role) || n >= 30)) candidates.add(c.id)
  }
  return [...candidates].filter(id=>!used.includes(id)).map(id=>{
    const key = id+':'+role
    const count = player?.counts?.[key] || 0
    const n = data?.base?.[key]?.n || 0
    const personal = !!player?.evidence?.[key]
    const evidence = [count && '최근 동일 라인 '+count+'판', personal && !count && '해당 라인 숙련 챔피언',
      n && 'KR 동일 라인 '+n+'픽'].filter(Boolean).join(' · ')
    const score = (player?.mastery?.[key] || 0) + Math.log1p(n)/10
    return {id,count,score,evidence,personal}
  }).sort((a,b)=>b.count-a.count || Number(b.personal)-Number(a.personal) || b.score-a.score).slice(0,3)
}
