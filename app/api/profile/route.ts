import { riot } from '../../../scripts/riot.ts'

let next = 0
export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const id = body?.id
  if (typeof id !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N} ]{1,29}#[\p{L}\p{N}]{2,10}$/u.test(id))
    return Response.json({}, { status: 400 })
  if (!process.env.RIOT_API_KEY || process.env.ENABLE_SCOUT !== 'true')
    return Response.json({}, { status: 503 })
  if (Date.now() < next) return Response.json({}, { status: 429 })
  next = Date.now() + 1200
  try {
    const account = await riot('/riot/account/v1/accounts/by-riot-id/' + id.split('#').map(encodeURIComponent).join('/'))
    const uuid = encodeURIComponent(account.puuid)
    const details = body.details === true
    const [profile, entries, top] = await Promise.all([
      riot('/lol/summoner/v4/summoners/by-puuid/' + uuid, true),
      details ? riot('/lol/league/v4/entries/by-puuid/' + uuid, true).catch(() => null) : undefined,
      details ? riot('/lol/champion-mastery/v4/champion-masteries/by-puuid/' + uuid + '/top?count=5', true).catch(() => null) : undefined
    ])
    type Mastery = { championId: number, championLevel: number, championPoints: number }
    const mains = Array.isArray(top) ? top.slice(0,5).map(({championId,championLevel,championPoints}:Mastery) =>
      ({championId,championLevel,championPoints})) : details ? null : undefined
    const solo = Array.isArray(entries) && entries.find(x => x.queueType === 'RANKED_SOLO_5x5')
    const tier = solo?.tier
    const ranked = !details ? undefined : !Array.isArray(entries) ? '조회 불가' :
      solo ? `${tier} ${solo.rank} · ${solo.leaguePoints} LP · ${solo.wins}승 ${solo.losses}패` : '배치 전 또는 기록 없음'
    return Response.json({
      ranked, mains, tier,
      id: account.gameName + '#' + account.tagLine,
      icon: profile.profileIconId, level: profile.summonerLevel
    })
  } catch (e) {
    const status = String(e).includes('HTTP 404') ? 404 : String(e).includes('HTTP 429') ? 429 : 502
    return Response.json({}, { status })
  }
}
