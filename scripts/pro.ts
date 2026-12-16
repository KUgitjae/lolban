import { readFileSync, writeFileSync } from 'node:fs'
const rows: { date: string, patch: string, url: string, league: string, teams: string[][], bans: string[] }[] = JSON.parse(readFileSync('.cache/pro.json', 'utf8'))
const counts: Record<string, number> = {}
function inc(id: string) { counts[id] = (counts[id] || 0) + 1 }
const seen = new Set<string>()
for (const row of rows) {
  const age = (Date.now() - Date.parse(row.date)) / 86400000
  if (!(age >= 0 && age <= 45) || seen.has(row.url)) continue
  if (!/^https:\/\//.test(row.url) || !row.league || !row.patch || row.teams.length !== 2 || row.teams.some(t => t.length !== 5) || new Set(row.teams.flat()).size !== 10) throw Error('프로 경기 형식 확인')
  seen.add(row.url)
  for (const team of row.teams) for (const [r, id] of team.entries()) {
    inc(id + ':' + r)
    for (const other of team) if (other !== id) inc(id + '+' + other)
  }
  for (const id of new Set(row.bans)) inc('ban:' + id)
}
if (!seen.size) throw Error('45일 내 경기 없음')
writeFileSync('public/pro.json', JSON.stringify({ counts, games: seen.size, sources: [...seen] }))
