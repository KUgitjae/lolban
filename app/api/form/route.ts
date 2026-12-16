import { riot } from '../../../scripts/riot.ts'
import { lanes } from '../../../lib/config.ts'
import type { Form } from '../../../lib/personal.ts'

export const maxDuration = 60
let next = 0
export async function POST(req: Request) {
  const id = (await req.json().catch(() => null))?.id
  if (typeof id !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N} ]{1,29}#[\p{L}\p{N}]{2,10}$/u.test(id))
    return Response.json({}, { status: 400 })
  if (!process.env.RIOT_API_KEY || process.env.ENABLE_SCOUT !== 'true') return Response.json({}, {status:503})
  if (Date.now() < next) return Response.json({}, {status:429})
  next = Date.now() + 10000
  try {
    const { puuid } = await riot('/riot/account/v1/accounts/by-riot-id/' + id.split('#').map(encodeURIComponent).join('/'))
    const ids: string[] = await riot('/lol/match/v5/matches/by-puuid/' + encodeURIComponent(puuid) + '/ids?queue=420&count=5')
    const games: Form = []
    for (const match of new Set(ids.slice(0,5))) {
      if (!/^KR_\d+$/.test(match)) continue
      if (req.signal.aborted) break
      const {info} = await riot('/lol/match/v5/matches/' + match)
      if (info.queueId !== 420 || info.gameDuration < 600) continue
      const p = info.participants.find((p: {puuid:string}) => p.puuid === puuid)
      const role = lanes.indexOf(p?.teamPosition)
      if (role >= 0 && Number.isInteger(p.championId) && typeof p.win === 'boolean')
        games.push({ championId:p.championId, role, win:p.win })
    }
    return Response.json({games})
  } catch (e) { return Response.json({}, {status:String(e).includes('HTTP 429') ? 429 : 502}) }
}
