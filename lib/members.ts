export const defaultMembers = [
  'JensenHuangOfTFT#NVDIA',
  'sleepychoco#KR1',
  '으아악#2633',
  'hihihimalayas#hihi',
  '초코한별#smp',
  '좌뇌엔 버섯 우뇌엔 실명#정찰완료',
  '54500391del#KR1',
  '카이훈남#lulu',
  'milgarou21#0412',
  '히히발라야#hihi',
]

// Seed once per browser so a local deletion survives a reload.
export function seedMembers(saved: string[], seeded = false) {
  if (seeded) return saved
  const existing = new Set(saved.map(id => id.normalize().toLowerCase()))
  return [...saved, ...defaultMembers.filter(id => !existing.has(id.toLowerCase()))]
}
