import type { Game } from '../lib/stats.ts'
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
export async function riot(path: string, kr = false, retry = false) {
  const key = process.env.RIOT_API_KEY
  if (!key) throw Error('RIOT_API_KEY 누락')
  for (let i = 0; ; i++) {
    if (retry) await wait(1300)
    const res = await fetch('https://' + (kr ? 'kr' : 'asia') + '.api.riotgames.com' + path, { headers: { 'X-Riot-Token': key }, cache: 'no-store', signal: AbortSignal.timeout(15000) })
    if (res.ok) return res.json()
    if (!retry || i >= 4 || (res.status !== 429 && res.status < 500)) throw Error('Riot HTTP ' + res.status)
    await wait(res.status === 429 ? 1000 * Number(res.headers.get('Retry-After') || 120) : 2000 * 2 ** i)
  }
}
export interface Source {
  players: (tier: string, page: number) => Promise<string[]>
  ids: (id: string) => Promise<string[]>
  game: (id: string) => Promise<Game>
}
export const source: Source = {
  async players(tier, page) {
    const apex = ['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(tier)
    const result = await riot('/lol/league/v4/' + (apex ? tier.toLowerCase() + 'leagues/by-queue/RANKED_SOLO_5x5' : 'entries/RANKED_SOLO_5x5/' + tier + '/I?page=' + page), true, true)
    return (apex ? result.entries : result).map((x: { puuid: string }) => x.puuid).filter(Boolean)
  },
  ids: id => riot('/lol/match/v5/matches/by-puuid/' + encodeURIComponent(id) + '/ids?queue=420&count=20', false, true),
  game: async id => (await riot('/lol/match/v5/matches/' + id, false, true)).info
}
