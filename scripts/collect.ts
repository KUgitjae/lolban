import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'
import { source } from './riot.ts'
import { aggregate, blend, fresh } from '../lib/stats.ts'
const [tiers = 'EMERALD,DIAMOND,MASTER,GRANDMASTER,CHALLENGER', limit = '50', prev = '0', page = '1', target = '0'] = process.argv.slice(2)
if (!/^\d+$/.test(target) || (+target && (+target < 300 || +prev)) || !/^[A-Z]+(,[A-Z]+)*$/.test(tiers) || !/^\d+$/.test(page) || !/^\d+$/.test(limit) || !(+prev >= 0 && +prev <= 1)) throw Error('인수 확인')
const cdn = 'https://ddragon.leagueoflegends.com/'
const versions: string[] = await (await fetch(cdn + 'api/versions.json')).json()
const [now, last] = [...new Set(versions.map(v => v.split('.').slice(0, 2).join('.')))]
const champs = await (await fetch(cdn + 'cdn/' + versions[0] + '/data/ko_KR/champion.json')).json()
const names = Object.fromEntries(Object.values(champs.data as Record<string, { key: string, id: string }>).map(c => [c.key, c.id]))
const desc = +target ? 'KR 다이아 I~챌린저 기준 유저' : 'KR ' + tiers + ' · 일반 티어 I · 이전 ' + last + ' × ' + prev
const a = fresh(now, desc), b = fresh(last, desc)
mkdirSync('.cache', { recursive: true })
async function cached<T>(name: string, get: () => Promise<T>): Promise<T> {
  const path = '.cache/' + name + '.json'
  if (existsSync(path)) return JSON.parse(readFileSync(path, 'utf8'))
  const v = await get()
  writeFileSync(path + '.tmp', JSON.stringify(v))
  renameSync(path + '.tmp', path)
  return v
}
const seen = new Set<string>()
const day = new Date().toISOString().slice(0, 10)
collect: for (const tier of tiers.split(',')) {
  const players = await cached(day + tier + page, () => source.players(tier, +page))
  for (const p of players.slice(0, +limit)) {
    if (!/^[\w-]+$/.test(p)) continue
    for (const id of await cached(day + p, () => source.ids(p))) {
      if (!/^KR_\d+$/.test(id) || seen.has(id)) continue
      seen.add(id)
      const g = await cached(id, () => source.game(id))
      aggregate(a, g, names); aggregate(b, g, names)
      if (+target && a.games >= +target) break collect
    }
    console.log(tier, seen.size, a.games)
  }
}
if (+target && a.games < 300) throw Error('현 패치 300경기 미달 · 기존 통계 유지')
if (!a.games) throw Error('현재 패치 유효 경기 없음')
writeFileSync('public/stats.json', JSON.stringify({ ...blend(a, b, +prev), collectedAt: Date.now(), currentOnly: +prev === 0 }))
