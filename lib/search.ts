export type Champ = { key?: string, id: string, name: string, tags: string[], image: { full: string } }
const fold = (s: string) => s.toLowerCase().replace(/[^a-z0-9가-힣ㄱ-ㅎ]/g, '')
export const initials = (s: string) => Array.from(s, c => 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor((c.charCodeAt(0) - 44032) / 588)] ?? c).join('')
export function search(list: Champ[], q: string) {
  const token = fold(q)
  return list.filter(c => [fold(c.name), initials(fold(c.name)), fold(c.id)].some(x => x.includes(token)))
}

