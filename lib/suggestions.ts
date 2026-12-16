import { initials } from './search.ts'

export const fold = (s: string) => s.normalize().toLowerCase().replace(/\s/g, '')
export type Candidate = { id: string, icon?: number, level?: number, rank?: string, source: string }

export function suggestions(query: string, members: string[], recent: string[], games: string[], remote?: Candidate, results: Candidate[] = []) {
  const key = fold(query)
  const found = new Map<string, Candidate>()
  function add(id: string, source: string) {
    if (!found.has(fold(id))) found.set(fold(id), {id, source})
  }
  if (remote) found.set(fold(remote.id), remote)
  for (const item of results) if (!found.has(fold(item.id))) found.set(fold(item.id), item)
  members.forEach(id => add(id, '저장된 멤버'))
  recent.forEach(id => add(id, '최근 조회'))
  if (key) games.forEach(id => add(id, '최근 분석 경기'))
  function rank(item: Candidate) {
    if (item === remote) return -1
    const id = fold(item.id)
    const name = key.includes('#') ? id : id.split('#')[0]
    if (name === key) return 0
    if (name.startsWith(key)) return 1
    if (name.includes(key)) return 2
    if (initials(name).includes(key)) return 3
    // Allow a single typo in a name prefix of at least three characters.
    if (key.length >= 3 && !key.includes('#') && name.length >= key.length) {
      let diff = 0
      for (let i = 0; i < key.length; i++) if (key[i] !== name[i]) diff++
      if (diff === 1) return 4
    }
    return Infinity
  }
  return [...found.values()].map(item => ({item, score:rank(item)}))
    .filter(x => Number.isFinite(x.score)).sort((a,b) => a.score - b.score)
    .slice(0, 5).map(x => x.item)
}
