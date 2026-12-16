import type { Pick } from './draft.ts'
import type { Champ } from './search.ts'
import type { recommend } from './engine.ts'

// Tactical alternatives when the current patch lacks enough direct matchups.
const answers = [
  ['Ahri Yasuo Yone Akali Irelia Riven Camille Leblanc LeeSin Vi JarvanIV Rakan Leona Samira Tristana Kalista', [
    ['Poppy','W로 돌진 차단'], ['Taliyah','E로 돌진 경로 봉쇄'], ['Lissandra','진입 후 궁으로 묶기'], ['Vex','이동기 사용 시 공포 압박']]],
  ['Zed Talon Fizz Katarina Akali Naafiri MasterYi Khazix Nocturne', [
    ['Lissandra','자기 궁으로 폭딜 회피'], ['Malzahar','진입 시 제압'], ['Galio','도발로 진입 저지'], ['Warwick','E로 피해 감소 후 공포']]],
  ['Malphite Ornn KSante Sion Chogath DrMundo Zac Sejuani Rammus Shen TahmKench', [
    ['Fiora','급소 고정 피해'], ['Gwen','체력 비례 피해'], ['Trundle','궁으로 방어력 탈취'], ['Vayne','은화살 고정 피해']]],
  ['Jax Tryndamere Irelia Yone Yasuo MasterYi Trundle XinZhao Vayne Draven Kalista', [
    ['Malphite','E로 공격 속도 감소'], ['Jax','반격으로 평타 회피'], ['Rammus','방어력과 도발'], ['Nilah','W로 평타 회피']]],
  ['Blitzcrank Thresh Nautilus Leona Rell Pyke Alistar Rakan', [
    ['Morgana','블랙 실드로 CC 차단'], ['Janna','진입 후 밀어내기'], ['Braum','앞에서 투사체 차단'], ['Taric','무적으로 후속 피해 차단']]],
  ['Ashe Varus Caitlyn Jhin Ezreal Lux Xerath Velkoz Ziggs Karma', [
    ['Sivir','주문 방어막으로 견제 흡수'], ['Braum','방패로 견제 차단'], ['Nami','회복으로 견제 버티기'], ['Fizz','재간둥이로 스킬 회피']]],
  ['Jinx Aphelios KogMaw Smolder Twitch Senna Zeri Kassadin Veigar AurelionSol Kayle', [
    ['Draven','초반 맞딜 압박'], ['Caitlyn','긴 사거리로 성장 견제'], ['Lucian','초반 짧은 교환'], ['Pantheon','초반 기절 연계'], ['Renekton','초반 분노 교환']]],
  ['Lulu Sona Yuumi Soraka Milio Nami Janna', [
    ['Nautilus','지정 궁으로 교전 시작'], ['Blitzcrank','그랩으로 고립'], ['Leona','연속 CC로 집중 공격']]],
] as const

export function responsePlan(champ: Champ, enemy: Champ) {
  for (const [ids, options] of answers) {
    if (!ids.split(' ').includes(enemy.id)) continue
    const match = options.find(([id]) => id === champ.id)
    if (match) return match[1]
  }
  return ''
}

export function openTargets(enemy: Pick[], ours: Pick[]) {
  return enemy.filter(p => p.role >= 0 && !ours.some(a => a.role === p.role)).reverse()
}

export function replies(ranked: ReturnType<typeof recommend>, enemy: Champ | undefined, list: Champ[]) {
  const roster = new Map(list.map(c => [c.id,c]))
  const tailored = ranked.some(x=>x.personal || x.fit)
  return ranked.map(row => {
    const champ = roster.get(row.id)!
    const tactic = enemy ? responsePlan(champ, enemy) : ''
    const direct = row.duel
    const advantage = direct && direct.lift > 0 && direct.rate > .5
    const reason = direct ? '보정 ' + (direct.rate * 100).toFixed(1) + '% · ' + direct.n + '전'
      : tactic || (row.personal ? row.short : row.fit ? row.fit.label + ' 선호' : row.short)
    const priority = advantage ? 3 : direct && direct.lift < 0 ? 0 : tactic ? 2 : 1
    const laneScore = row.score + [ -9, 0, 5, 10 ][priority] + (row.personal ? 4 : 0)
    return { ...row, reason, tactic, priority, champ, laneScore }
  }).sort((a,b) => (tailored ? b.laneScore-a.laneScore : 0) || b.priority - a.priority || (b.duel?.lift || 0) - (a.duel?.lift || 0) || b.score - a.score).slice(0,3)
}


export function laneOptions(ranked: ReturnType<typeof recommend>, enemy: Pick[], list: Champ[]) {
  return Array.from({length:5}, (_,role) => {
    const opponent = enemy.find(p => p.role === role)
    return replies(ranked.filter(x => x.r === role), list.find(c => c.id === opponent?.id), list)
  })
}
