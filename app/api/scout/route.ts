import { riot } from '../../../scripts/riot.ts'
import type { Game } from '../../../lib/stats.ts'
import { lanes } from '../../../lib/config.ts'
export const maxDuration = 60
let busy = false, last = 0
export async function POST(req: Request) {
  if (process.env.ENABLE_SCOUT !== 'true' || !process.env.RIOT_API_KEY) return Response.json({ error: '서버에서 Riot 키와 ENABLE_SCOUT 설정을 확인하세요.' }, { status: 503 })
  if (busy || Date.now() - last < 30000) return Response.json({ error: '30초 후 다시 시도하세요.' }, { status: 429 })
  const body = await req.json().catch(() => null)
  if (!Array.isArray(body?.ids) || body.ids.length !== 2 || body.ids.some((s: unknown) => typeof s !== 'string' || !/^([^#\r\n]{2,30})#([\p{L}\d]{2,10})$/u.test(s)) || !Number.isInteger(body.role) || !lanes[body.role]) return Response.json({ error: '두 Riot ID와 라인을 확인하세요.' }, { status: 400 })
  busy = true; last = Date.now()
  try {
    const rows = []
    const cache = new Map<string, Game>()
    for (const id of body.ids) {
      const { puuid } = await riot('/riot/account/v1/accounts/by-riot-id/' + id.split('#').map(encodeURIComponent).join('/'))
      const ids: string[] = await riot('/lol/match/v5/matches/by-puuid/' + encodeURIComponent(puuid) + '/ids?queue=420&count=10')
      const result = []
      for (const mid of ids.filter(x => x.startsWith('KR_'))) {
        if (!cache.has(mid)) {
          await new Promise(resolve => setTimeout(resolve, 350))
          cache.set(mid, (await riot('/lol/match/v5/matches/' + mid)).info)
        }
        const g = cache.get(mid)!
        type Details = Game['participants'][number] & { puuid: string, kills: number, deaths: number, assists: number, totalMinionsKilled: number, neutralMinionsKilled: number }
        const p = (g.participants as Details[]).find(x => x.puuid === puuid)
        if (p && p.teamPosition === lanes[body.role] && g.gameDuration >= 600) result.push({ id: p.championName, win: p.win, k: p.kills, d: p.deaths, a: p.assists, cs: (p.totalMinionsKilled + p.neutralMinionsKilled) * 60 / g.gameDuration })
      }
      rows.push(result)
    }
    const players = new Set<string>()
    for (const match of cache.values()) {
      for (const p of match.participants) {
        const { riotIdGameName, riotIdTagline } = p as typeof p & { riotIdGameName?: string, riotIdTagline?: string }
        if (riotIdGameName && riotIdTagline) players.add(riotIdGameName + '#' + riotIdTagline)
      }
    }
    return Response.json({ rows, players: [...players] })
  } catch (e) { return Response.json({ error: 'ID, API 키 및 호출 한도를 확인하세요. ' + (String(e).match(/HTTP \d+/)?.[0] || '') }, { status: 502 }) }
  finally { busy = false }
}
