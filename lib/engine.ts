import { signature, laneThreat, type Profile } from './personal.ts'
import { infer, suits, tactical, openRoles } from './tactics.ts'
import { roles, weights, banWeights } from './config.ts'
import type { Champ } from './search.ts'
import type { Count, Data, Stat } from './stats.ts'
import type { Pick } from './draft.ts'
export type { Profile } from './personal.ts'
export type Pro = { games?: number, counts?: Record<string, number>, sources?: string[] }
export const smooth = (s?: Count, prior = .5, k = 100) => s ? (s.w + k * prior) / (s.n + k) : prior
const clamp = (n: number) => Math.max(0, Math.min(100, n))
const key = (id: string, r: number) => id + ':' + r
const pct = (x: number) => (100 * x).toFixed(1) + '%'
export function confidence(n: number) { return n >= 300 ? '높음' : n >= 100 ? '보통' : n >= 30 ? '낮음' : '부족' }
export function currentMeta(data: Data, version: string, now = Date.now()) {
  const age = now - (data.collectedAt || 0)
  return data.currentOnly && data.games >= 300 && data.patch === version.split('.').slice(0, 2).join('.') && age >= 0 && age < 48 * 3600000
}

export function championTier(data:Data,id:string,role:number,ban=false) {
  const stat = data.base?.[key(id,role)]
  if (!data.currentOnly || !(data.games>=300 && stat?.n>=30)) return
  const meta = clamp(50 + (smooth(stat,.5,200)-.5)*500)
  const presence = clamp(500 * stat.n / (2 * data.games))
  const pressure = clamp(300 * (data.bans?.[id] || 0) / data.games)
  const power = ban ? .35 * meta + .25 * presence + .4 * pressure
                    : .55 * meta + .35 * presence + .1 * pressure
  return {power, tier:power >= 70 ? 'S' : power >= 55 ? 'A' : power >= 40 ? 'B' : 'C', stat}
}

export function rankCandidates(list: Champ[], data: Data, pro: Pro, used: string[], ally: Pick[], enemy: Pick[], ours: (Profile | undefined)[], theirs: (Profile | undefined)[], ban: boolean, focus = -1, live?: Data) {
  const base = data.base || {}, pairs = data.pairs || {}, pc = pro.counts || {}
  ally=infer(ally,data)
  enemy=infer(enemy,data)
  const names = new Map(list.map(c => [c.id, c.name]))
  const unavailable = new Set([...used,...ally.map(p=>p.id),...enemy.map(p=>p.id)])
  const available = list.filter(c => !unavailable.has(c.id))
  const free = openRoles(ban ? enemy : ally)
  const chars = new Map(list.map(c => [c.id, c]))
  const openAllies = ours.map((p,r) => ally.some(x => x.role === r) ? undefined : p)
  const targets = openAllies.flatMap((p, r) => Object.entries(p?.pools || {}).filter(([k, v]) => k.endsWith(':' + r) && v >= 4).map(([k]) => k))
  const openEnemies = theirs.map((p,r) => enemy.some(x => x.role === r) ? undefined : p)
  const rivals = ban ? ally : enemy
  const friends = ban ? enemy : ally
  const unknown = rivals.filter(p => p.role < 0)
  // Calculate each possible lane opponent's weight once per draft, not once per candidate.
  const matchups = roles.map((_,r) => {
    if (!free.includes(r) || rivals.some(p => p.role === r)) return []
    const opponent = (ban ? ours : theirs)[r]
    function possibilities(players: {id: string}[]) {
      return players.flatMap(p => {
        const k = key(p.id,r)
        const n = base[k]?.n || 0
        if (!n) return []
        const main = signature(opponent, k)
        return [{id:p.id, k, weight:n * (main ? 1 + main.power / 40 : 1)}]
      })
    }
    const unresolved = possibilities(unknown)
    return unresolved.length ? unresolved : possibilities(available)
  })
  const candidates = []
  for (const c of available) for (const r of free) {
    if (focus >= 0 && r !== focus) continue
    const id = c.id, k = key(id, r), s: Stat | undefined = base[k]
    const player = (ban ? theirs : ours)[r]
    const threat = signature(openEnemies[r], k, ban)
    const protectedPick = ban && openAllies.some((p,i) => signature(p, key(id,i)))
    const level = player?.pools[k]
    const form = player?.recent?.[k] || 0
    const proN = pc[k] || 0
    const recent=live?.base?.[k]?.n||0
    const bans=live?.bans?.[id]||0
    if (!level && !form && !proN && !recent && !suits(id,r) && (!s || s.n < 30)) continue
    // A stray off-role game must not bring a closed lane back into the pool.
    if (free.length < roles.length && !form && proN < 3) {
      const peak = Math.max(...roles.map((_,i)=>base[key(id,i)]?.n || 0))
      const share = (s?.n || 0) / (peak || 1)
      if (peak >= 100 && share < .05 && !level) continue
      if (!suits(id,r) && (s?.n || 0) < 30 && !level && recent < 3) continue
    }
    const reasons = [(ban ? '상대' : '우리') + ' 남은 라인 · ' + roles[r]]
    const wr = smooth(s, .5, 200)
    if (player && (level || form)) {
      reasons.push((ban ? '상대 ' : '우리 ') + player.name + ' · ' + (player.evidence?.[k] || '숙련 ' + level + '/5'))
    }
    if (s && s.n>=30) reasons.push('기본 ' + pct(wr) + ' · ' + Math.round(s.n) + '전 · 픽 ' + pct(s.n / (2 * data.games)) + ' · 밴 ' + pct((data.bans[id] || 0) / data.games))
    const samples: number[] = []
    function lift(other: string, same: boolean, show = true) {
      const pair = pairs[k + (same ? '+' : '-') + other]
      if (!pair || pair.n < 30) return 0
      const z = smooth(base[other], .5, 200)
      const prior = wr + (same ? 1 : -1) * (z - .5)
      const adjusted = smooth(pair, prior, same ? 150 : 100)
      if (show) {
        samples.push(pair.n)
        const name = other.split(':')[0]
        reasons.push((names.get(name) || name) + (same ? ' 조합 ' : ' 상대 ') + pct(adjusted) + ' · ' + Math.round(pair.n) + '전')
      }
      return adjusted - prior
    }
    const fixed = rivals.find(p => p.role === r)
    const pair = !ban && fixed ? pairs[k + '-' + key(fixed.id, r)] : undefined
    let counter = 0
    if (fixed) counter = lift(key(fixed.id, r), false)
    else {
      let total = 0, weighted = 0
      for (const opponent of matchups[r]) {
        if (opponent.id === id) continue
        weighted += opponent.weight * lift(opponent.k, false, false)
        total += opponent.weight
      }
      counter = weighted / (total || 1)
      if (counter) reasons.push('미확정 상대 픽률·주력 가중 상성 ' + (100 * counter).toFixed(2) + '%p')
    }
    const combos = friends.map(p => {
      const role = p.role >= 0 ? p.role : roles.map((_, i) => i).sort((a, b) => (base[key(p.id, b)]?.n || 0) - (base[key(p.id, a)]?.n || 0))[0]
      return lift(key(p.id, role), true)
    })
    const syn = combos.reduce((a, b) => a + b, 0) / (combos.length || 1)
    const proPair = friends.reduce((sum, p) => sum + (pc[id + '+' + p.id] || 0), 0)
    const pn = proN + proPair + (ban ? pc['ban:' + id] || 0 : 0)
    if (pn) reasons.push('프로 ' + pro.games + '경기 중 해당 라인 ' + proN + '픽 · 동반 픽 ' + proPair + '회' + (ban ? ' · ' + (pc['ban:' + id] || 0) + '밴' : ''))
    const skill = level ? [0, 10, 35, 60, 85, 100][level] : 50
    const meta = clamp(50 + (wr - .5) * 500)
    const professional = pro.games ? clamp(100 * pn / pro.games) : 50
    let score = 0, balance = 50
    if (ban) {
      const protect = Math.max(0, fixed ? counter : 0, ...targets.filter(x => x.endsWith(':' + r)).map(x => lift(x, false)))
      const br = (data.bans?.[id] || 0) / (data.games || 1)
      if (fixed && counter > 0) reasons.push('우리 ' + (names.get(fixed.id) || fixed.id) + ' 카운터 차단')
      const w = banWeights
      score = (w.enemy * skill + w.protect * clamp(50 + protect * 600) + w.deny * clamp(50 + syn * 600) + w.pro * professional + w.meta * (meta * .6 + clamp(300 * br) * .4)) / 100
      if (protectedPick) { score -= 10; reasons.push('아군 주력 챔피언 보호 −10점') }
    } else {
      const tags = ally.flatMap(p => chars.get(p.id)?.tags || [])
      for (const [tag, label] of [['Tank', '전방'], ['Support', '보호·CC 후보'], ['Mage', '마법 피해 후보']]) {
        if (ally.length && !tags.includes(tag) && c.tags.includes(tag)) { balance += 15; reasons.push(label + ' 보완 (태그 추정)') }
      }
      const ratio = (x: Stat) => x.ap / (x.ad + x.ap || 1)
      const stats = ally.map(p => base[key(p.id, p.role)]).filter(Boolean)
      if (s && stats.length) {
        const ap = stats.reduce((a, x) => a + ratio(x), 0) / stats.length
        if ((ap < .35 && ratio(s) > .6) || (ap > .65 && ratio(s) < .4)) { balance += 20; reasons.push('물리·마법 편중 완화') }
      }
      const flex = free.filter(i => base[key(id, i)]?.n >= 100).length
      if (flex > 1) reasons.push(flex + '개 포지션 가능')
      const w = weights
      score = (w.mastery * skill + w.counter * clamp(50 + counter * 600) + w.balance * clamp(balance + Math.max(0, flex - 1) * 5) + w.synergy * clamp(50 + syn * 600) + w.pro * professional + w.base * meta) / 100
    }
    if (form) score += form + (ban ? 0 : Math.max(0,form)*.6)
    if (fixed && counter > 0) {
      const bonus = Math.min(8, counter * 160)
      score += bonus
      reasons.push((ban ? '우리 선픽 보호' : '상대 선픽 대응') + ' · ' + (names.get(fixed.id) || fixed.id) + ' +' + bonus.toFixed(1))
    }
    const style = !ban && player?.style
    const fit = style && c.tags[0] === style.tag ? style : undefined
    if (fit) {
      score += Math.min(5,fit.count * 1.5)
      reasons.push('동일 라인 최근 ' + fit.total + '전 중 ' + fit.count + '전 ' + fit.label + ' 플레이')
    }
    const tactic=tactical(c,ban?enemy:ally,ban?ally:enemy,ban)
    score+=tactic.bonus
    reasons.push(...tactic.reasons)
    // Shrink small win samples toward 50%. Ban pressure matters more on ban turns.
    let tier = ''
    const rating = championTier(data,id,r,ban)
    if (rating) {
      const {power} = rating
      tier = rating.tier
      score += (power - 35) * .4
      reasons.push('KR ' + tier + '티어 · 라인 ' + s.n + '픽')
    }
    if(live?.games && (recent||(ban && bans))){
      score+=Math.min(6,(recent+(ban?bans*1.5:0))*32/(live.games+12))
      reasons.push('최근 '+live.games+'전 · 해당 라인 '+recent+'픽 / '+bans+'밴')
    }else if(!s && !pn)reasons.push('역할 기반 추정 · 랭크 표본 없음')
    const target = threat && !protectedPick ? threat : undefined
    if (threat) {
      const action = protectedPick ? '양 팀 주력 중복' : ban ? '저격 밴' : '상대 주력 선점'
      reasons.push([action, threat.name, threat.tier, threat.evidence].filter(Boolean).join(' · '))
      if (!ban) score += threat.power * (level || form ? .12 : .05)
    }
    // Score only actionable threats. Keep rank separate from win-rate estimates.
    const danger = laneThreat(theirs[r],ours[r])
    const favorable = fixed && counter > 0 && (pairs[k+'-'+key(fixed.id,r)]?.n || 0) >= 30
    const risk = !ban && fixed && counter < -.015
    const weight = ban
      ? protectedPick ? 0 : target ? 1 : favorable ? .7 : level || form ? .4 : 0
      : risk ? -.5 : favorable ? .85 : level || form ? .7 : target ? .4 : 0
    const tierBonus = Math.round(danger * weight)
    const action = ban ? target ? '주력 차단' : favorable ? '선픽 보호' : '최근·숙련 픽 견제'
      : risk ? '불리한 상성' : favorable ? '맞라인 대응' : level || form ? '익숙한 픽 우대' : '주력 선점'
    const tierReason = tierBonus ? '상대 ' + roles[r] + ' ' + theirs[r]?.tier +
      (ours[r]?.tier ? ' vs 우리 ' + ours[r]?.tier : '') + ' · ' + action : ''
    if (tierReason) reasons.push(tierReason)
    if (!ban || !target) score += tierBonus
    const short = protectedPick ? '우리 주력 보호' :
      target ? (ban ? '저격 · ' : '선점 · ') + target.name.split('#')[0] :
      fixed && counter > .015 ? (names.get(fixed.id) || fixed.id) + (ban ? ' 보호' : ' 카운터') :
      level || form ? (level ? '숙련 챔피언' : '최근 플레이') :
      tactic.reasons.length > 1 ? tactic.reasons[1] :
      tier ? 'KR ' + tier + '티어' :
      syn > .01 ? (ban ? '시너지 차단' : '아군 시너지') :
      tactic.bonus ? (tactic.reasons[0].split(' · ')[1] || '').split(' / ')[0] + (ban ? ' 차단' : ' 보완') :
      roles[r] + (ban ? ' 선택지 견제' : ' 자리 확보')
    const estimate = !ban && s?.n >= 100 ? clamp((wr + .6 * counter + .4 * syn) * 100) : null
    const n = Math.round(Math.min(s?.n || 0, ...samples))
    const category = ban ? '밴' : counter > .015 ? '카운터' : balance > 50 ? '조합 보완' : s && s.n < .02 * data.games ? '깜짝픽' : '안정적'
    const duel = fixed && pair && pair.n >= 30 ? {
      n: pair.n, lift: counter, rate: clamp((wr - smooth(base[key(fixed.id,r)], .5, 200) + .5 + counter) * 100) / 100
    } : undefined
    const composition = tactic.bonus + syn * 100
    candidates.push({ id, r, composition, tierBonus, tierReason, duel, tier, target, short, fit, personal: Boolean(level || form), score: clamp(score), reasons, estimate, n, category, delta: null as number | null })
  }
  for (const r of free) {
    const options = candidates.filter(x => x.r === r && x.estimate !== null)
    const count = (x: typeof options[number]) => base[key(x.id, r)].n
    const total = options.reduce((a, x) => a + count(x), 0)
    const avg = options.reduce((a, x) => a + count(x) * x.estimate!, 0) / (total || 1)
    for (const x of options) x.delta = x.estimate! - avg
  }
  // A lower tier cannot overtake a higher one through mastery or synergy.
  if (ban && candidates.some(x => x.target)) {
    candidates.sort((a,b) => {
      if (!a.target || !b.target) return Number(!!b.target)-Number(!!a.target) || b.score-a.score
      return b.target.rankOrder-a.target.rankOrder ||
        b.target.points-a.target.points || b.target.mastery-a.target.mastery ||
        b.composition-a.composition || b.score-a.score
    })
    // Keep the displayed priority index monotonic within each rank band.
    let ceiling = 100
    for (const x of candidates) {
      if (!x.target) { x.score *= .59; continue }
      const {rankOrder,mastery} = x.target
      x.score = Math.min(ceiling, 60 + rankOrder*.95 + mastery*.6 + x.tierBonus*.01 + x.score*.001)
      ceiling = x.score
    }
    return candidates
  }
  return candidates.sort((a, b) => b.score - a.score)
}

// Keep flex champions in every viable lane until the overall TOP 10 is built.
export function recommend(...args: [...Parameters<typeof rankCandidates>, number?]) {
  const [list,data,pro,used,ally,enemy,ours,theirs,ban,focus,live,limit=10] = args
  const candidates = rankCandidates(list,data,pro,used,ally,enemy,ours,theirs,ban,focus,live)
  const seen = new Set<string>()
  return candidates.filter(x => !seen.has(x.id) && seen.add(x.id)).slice(0, limit)
}
