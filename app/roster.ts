import { useEffect, useState } from 'react'
import type { Champ } from '../lib/search'
export function useRoster() {
  const [list, set] = useState<Champ[]>([])
  const [v, version] = useState('')
  const [error, fail] = useState(false)
  useEffect(() => {
    const base = 'https://ddragon.leagueoflegends.com/'
    async function load() {
      const [latest] = await (await fetch(base + 'api/versions.json')).json()
      const { data } = await (await fetch(base + 'cdn/' + latest + '/data/ko_KR/champion.json')).json()
      version(latest)
      set((Object.values(data) as Champ[]).sort((a, b) => a.name.localeCompare(b.name, 'ko')))
    }
    load().catch(() => fail(true))
  }, [])
  return { list, v, error }
}
