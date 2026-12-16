import type {Champ} from './search'
import type {Data} from './stats'
import type {Pick} from './draft'
import {roles} from './config.ts'

// 통계가 비어 있을 때 쓰는 포지션과 조합 특성. 승률 데이터와 분리한다.
const lanes=[
 'Malphite Ornn Aatrox Gnar Renekton Jax Camille Gwen Kennen KSante Poppy Rumble Ambessa Jayce Fiora Darius Garen Gragas Shen Sion Sett',
 'JarvanIV Vi LeeSin XinZhao Sejuani Poppy Wukong MonkeyKing Maokai Amumu Nocturne Diana Viego Elise Nidalee Kindred Graves Zac Rammus',
 'Ahri Orianna Galio Syndra Azir Taliyah Viktor Sylas Aurora Ryze Akali Yasuo Yone Zed Annie Lissandra TwistedFate Leblanc Lux',
 'Jinx Caitlyn Ezreal Kaisa Xayah Ashe Varus Sivir Aphelios Jhin Lucian Draven MissFortune Kalista Zeri Vayne Smolder Tristana',
 'Nautilus Rell Leona Thresh Lulu Nami Alistar Bard Rakan Braum Milio Renata Soraka Janna Karma Lux Blitzcrank Poppy Morgana'
].map(x=>x.split(' '))
const traits=[
 ['전방','Malphite Ornn Poppy Sion Shen KSante JarvanIV Sejuani Maokai Amumu Zac Rammus Galio Nautilus Rell Leona Alistar Braum'],
 ['교전 개시','Malphite Ornn Kennen Gnar JarvanIV Vi Sejuani Amumu Zac Rakan Rell Nautilus Leona Ashe Lissandra Annie Maokai'],
 ['아군 보호','Shen Poppy Braum Lulu Janna Milio Renata Nami Soraka Thresh Orianna Galio Karma Morgana'],
 ['지속 화력','Jinx Kaisa Xayah Ashe Aphelios Sivir Zeri Vayne Smolder Azir Ryze Gwen Jax Kindred Tristana'],
 ['마법 피해','Rumble Kennen Gwen Gragas Galio Diana Elise Nidalee Ahri Orianna Syndra Azir Taliyah Viktor Sylas Aurora Ryze Akali Annie Lissandra Lux']
].map(([name,ids])=>({name,ids:ids.split(' ')}))
export const suits=(id:string,r:number)=>lanes[r]?.includes(id)
export function infer(picks:Pick[],data:Data){
 const taken=new Set(picks.map(p=>p.role))
 return picks.map(p=>{
 if(p.role>=0)return p
 const best=roles.map((_,r)=>({r,n:data.base?.[p.id+':'+r]?.n||(suits(p.id,r)?1:0)})).filter(x=>x.n&&!taken.has(x.r)).sort((a,b)=>b.n-a.n)[0]
 if(!best)return p
 taken.add(best.r)
 return {...p,role:best.r}
 })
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