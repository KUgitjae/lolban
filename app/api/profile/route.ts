import { riot } from '../../../scripts/riot.ts'

let next = 0
export async function POST(req: Request) {
  const id = (await req.json().catch(() => null))?.id
  if (typeof id !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N} ]{1,29}#[\p{L}\p{N}]{2,10}$/u.test(id))
    return Response.json({}, { status: 400 })
  if (!process.env.RIOT_API_KEY || process.env.ENABLE_SCOUT !== 'true')
    return Response.json({}, { status: 503 })
  if (Date.now() < next) return Response.json({}, { status: 429 })
  next = Date.now() + 1200
  try {
    const account = await riot('/riot/account/v1/accounts/by-riot-id/' + id.split('#').map(encodeURIComponent).join('/'))
    const profile = await riot('/lol/summoner/v4/summoners/by-puuid/' + encodeURIComponent(account.puuid), true)
    return Response.json({
      id: account.gameName + '#' + account.tagLine,
      icon: profile.profileIconId, level: profile.summonerLevel
    })
  } catch (e) {
    const status = String(e).includes('HTTP 404') ? 404 : String(e).includes('HTTP 429') ? 429 : 502
    return Response.json({}, { status })
  }
}
