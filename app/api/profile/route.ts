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
    const profile = await riot('/lol/summoner/v4/summoners/by-puuid/' + encodeURIComponent(account.puuid), true)
    type Mastery = { championId: number, championLevel: number, championPoints: number }
    let mains: Mastery[] | null | undefined
    let tier: string | undefined
    let ranked: string | undefined
    if (body.details === true) {
      try {
        const entries = await riot('/lol/league/v4/entries/by-puuid/' + encodeURIComponent(account.puuid), true)
        const solo = entries.find((x: { queueType: string }) => x.queueType === 'RANKED_SOLO_5x5')
        tier = solo?.tier
        ranked = solo ? `${solo.tier} ${solo.rank} · ${solo.leaguePoints} LP · ${solo.wins}승 ${solo.losses}패` : '배치 전 또는 기록 없음'
      } catch { ranked = '조회 불가' }
      try {
        const top: Mastery[] = await riot('/lol/champion-mastery/v4/champion-masteries/by-puuid/' + encodeURIComponent(account.puuid) + '/top?count=5', true)
        mains = top.slice(0, 5).map(({ championId, championLevel, championPoints }) =>
          ({ championId, championLevel, championPoints }))
      } catch { mains = null }
    }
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
