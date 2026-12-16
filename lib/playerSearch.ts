import { fold, type Candidate } from './suggestions.ts'

export function profileCandidate(name: unknown, tag: unknown, icon: unknown, level: unknown, source: string): Candidate | undefined {
  if (typeof name !== 'string' || typeof tag !== 'string' ||
      !/^[^#\r\n]{2,30}$/u.test(name) || !/^[\p{L}\d]{2,10}$/u.test(tag)) return
  const number = (x: unknown) => typeof x === 'number' && Number.isSafeInteger(x) && x >= 0 ? x : undefined
  return { id: name + '#' + tag, icon: number(icon), level: number(level), source }
}

// Keep provider-specific fields out of the client response.
export async function searchPlayers(name: string): Promise<Candidate[]> {
  const url = new URL('https://op.gg/api/v1.0/internal/bypass/summoners/kr/autocomplete')
  url.searchParams.set('keyword', name)
  const res = await fetch(url, { signal: AbortSignal.timeout(3500), headers: { Accept: 'application/json' } })
  if (!res.ok) throw Error('Search unavailable')
  const body = await res.json()
  const rows = body?.data?.summoners ?? body?.summoners ?? body?.data ?? body
  if (!Array.isArray(rows)) throw Error('Unknown search response')
  const results: Candidate[] = []
  for (const row of rows.slice(0, 30)) {
    const p = row?.summoner ?? row
    if (!p) continue
    const candidate = profileCandidate(p.game_name ?? p.gameName ?? p.name, p.tagline ?? p.tag_line ?? p.tagLine,
      p.profile_image_id ?? p.profileIconId ?? p.profile_icon_id, p.level ?? p.summonerLevel, 'OP.GG')
    if (!candidate) continue
    const solo = p.solo_tier_info ?? p.tier_info ?? p.tierInfo
    if (typeof solo?.tier === 'string' && /^[A-Z]{4,12}$/i.test(solo.tier)) {
      const division = solo.division ?? solo.rank
      const lp = solo.lp ?? solo.league_points
      candidate.rank = [solo.tier, /^[IV1-4]{1,3}$/.test(String(division)) ? division : '',
        Number.isInteger(lp) ? '· ' + lp + ' LP' : ''].filter(Boolean).join(' ')
    }
    results.push(candidate)
  }
  if (rows.length && !results.length) throw Error('Unknown account fields')
  return results.filter(p => fold(p.id.split('#')[0]).includes(fold(name)))
}
