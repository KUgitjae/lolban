import type {Champ} from './search'
import type {Data} from './stats'
import type {Pick} from './draft'
import {roles} from './config.ts'

// 통계가 비어 있을 때 쓰는 포지션과 조합 특성. 승률 데이터와 분리한다.
const lanes=[
 'Malphite Ornn Aatrox Gnar Renekton Jax Camille Gwen Kennen KSante Poppy Rumble Ambessa Jayce Fiora Darius Garen Gragas Shen Sion Sett Yorick Nasus DrMundo Mordekaiser Singed Tryndamere Urgot Illaoi Teemo Chogath Kayle Olaf Quinn Riven Volibear Vayne Irelia Yone Yasuo Gangplank TahmKench Vladimir Kled Warwick Trundle Zac Heimerdinger Zaahen',
 'JarvanIV Vi LeeSin XinZhao Sejuani Poppy Wukong MonkeyKing Maokai Amumu Nocturne Diana Viego Elise Nidalee Kindred Graves Zac Rammus Shaco Kayn Evelynn Khazix Belveth MasterYi Volibear Warwick Shyvana Udyr Rengar Fiddlesticks Lillia Briar Hecarim Skarner Ivern Nunu RekSai Ekko Karthus Trundle Zed Talon Qiyana DrMundo Naafiri Pantheon Brand Gragas Gwen',
 'Ahri Orianna Galio Syndra Azir Taliyah Viktor Sylas Aurora Ryze Akali Yasuo Yone Zed Annie Lissandra TwistedFate Leblanc Lux Veigar Fizz Malzahar Xerath Vladimir Kassadin AurelionSol Velkoz Ziggs Anivia Cassiopeia Corki Hwei Zoe Vex Ekko Katarina Mel Naafiri Qiyana Talon Akshan Brand Swain Neeko Irelia Jayce Smolder Kennen Gragas Tristana Zilean Heimerdinger',
 'Jinx Caitlyn Ezreal Kaisa Xayah Ashe Varus Sivir Aphelios Jhin Lucian Draven MissFortune Kalista Zeri Vayne Smolder Tristana Nilah Samira Twitch KogMaw Corki Ziggs Swain Seraphine',
 'Nautilus Rell Leona Thresh Lulu Nami Alistar Bard Rakan Braum Milio Renata Soraka Janna Karma Lux Blitzcrank Poppy Morgana TahmKench Sona Zilean Velkoz Xerath Zyra Brand Shaco Neeko Swain Fiddlesticks Taric Pantheon Maokai Galio Mel Seraphine'
].map(x=>x.split(' '))
const traits=[
 ['전방','Malphite Ornn Poppy Sion Shen KSante JarvanIV Sejuani Maokai Amumu Zac Rammus Galio Nautilus Rell Leona Alistar Braum'],
 ['교전 개시','Malphite Ornn Kennen Gnar JarvanIV Vi Sejuani Amumu Zac Rakan Rell Nautilus Leona Ashe Lissandra Annie Maokai'],
 ['아군 보호','Shen Poppy Braum Lulu Janna Milio Renata Nami Soraka Thresh Orianna Galio Karma Morgana'],
 ['지속 화력','Jinx Kaisa Xayah Ashe Aphelios Sivir Zeri Vayne Smolder Azir Ryze Gwen Jax Kindred Tristana'],
 ['마법 피해','Rumble Kennen Gwen Gragas Galio Diana Elise Nidalee Ahri Orianna Syndra Azir Taliyah Viktor Sylas Aurora Ryze Akali Annie Lissandra Lux']
].map(([name,ids])=>({name,ids:ids.split(' ')}))
export const suits=(id:string,r:number)=>lanes[r]?.includes(id)
const primary: Record<string, number> = {
  Vayne: 3, Tristana: 3, Smolder: 3, Corki: 3, Yasuo: 2, Yone: 2, Zed: 2, Talon: 2,
  Qiyana: 2, Naafiri: 2, Vladimir: 2, Warwick: 1, Zac: 1, Seraphine: 4, Lux: 4
}
export function openRoles(lineup: Pick[]) {
  if (lineup.length >= roles.length) return []
  return roles.map((_,r)=>r).filter(r=>!lineup.some(p=>p.role===r))
}

export function infer(picks: Pick[], data: Data) {
  // Reserve manual assignments, then compare complete lineups so flex picks can move.
  const taken = new Set(picks.filter(p => p.role >= 0).map(p => p.role))
  const options = picks.map(p => {
    const counts = roles.map((_, r) => data.base?.[p.id + ':' + r]?.n || 0)
    const peak = Math.max(...counts)
    return counts.map((n, r) => {
      if (n >= 3 && n >= peak * .05) return n / peak
      return suits(p.id, r) ? (peak >= 3 ? .04 : primary[p.id] === r ? 1.5 : 1) : 0
    })
  })
  let best = picks, bestScore = -1
  const current = [...picks]
  function search(i: number, score: number): void {
    if (i === picks.length) {
      if (score > bestScore) { best = [...current]; bestScore = score }
      return
    }
    if (picks[i].role >= 0) return search(i + 1, score)
    options[i].forEach((weight, role) => {
      if (!weight || taken.has(role)) return
      current[i] = { ...picks[i], role }
      taken.add(role)
      search(i + 1, score + 6 + weight)
      taken.delete(role)
    })
    current[i] = picks[i]
    search(i + 1, score)
  }
  search(0, 0)
  return best
}
export function coverage(picks:Pick[]){
 return traits.filter(t=>picks.some(p=>t.ids.includes(p.id))).map(t=>t.name)
}
export function tactical(c:Champ,friends:Pick[],opponents:Pick[],ban:boolean){
 const own=coverage(friends),other=coverage(opponents)
 const fills=coverage([{id:c.id,role:-1}]).filter(x=>!own.includes(x))
 let bonus=Math.min(3,fills.length)*2
 const reasons=[(ban?'상대 ':'')+(friends.length?'조합 보완 · ':'역할 · ')+(fills.join(' / ')||c.tags.map(t=>({Tank:'탱커',Fighter:'전사',Mage:'마법사',Assassin:'암살자',Marksman:'원거리 딜러',Support:'서포터'}[t]||t)).join(' / '))]
 if(other.includes('교전 개시')&&fills.includes('아군 보호')){bonus+=6;reasons.push('진입 조합 대응')}
 if(own.includes('지속 화력')&&fills.includes('아군 보호')){bonus+=5;reasons.push('지속 딜러 보호')}
 if(own.includes('교전 개시')&&fills.includes('지속 화력')){bonus+=4;reasons.push('교전 후속 화력')}
 return {bonus,reasons}
}