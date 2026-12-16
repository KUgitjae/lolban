export const roles = ['탑', '정글', '미드', '원딜', '서폿']
export const lanes = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY']
export const presets = ['토너먼트', '스네이크', '커스텀']
export const weights = { mastery: 40, counter: 20, balance: 15, synergy: 10, pro: 10, base: 5 }
export const banWeights = { enemy: 35, protect: 25, deny: 20, pro: 10, meta: 10 }
export function sequence(mode: number, n: number, red: boolean, custom: string) {
  const bans = 'br'.repeat(n)
  const seq = mode === 2 ? custom.replace(/\s/g, '') : mode === 1 ? bans + 'BRRBBRRBBR' : 'brbrbrBRRBBR' + (n === 5 ? 'rbrb' : '') + 'RBBR'
  if (!/^[brBR]+$/.test(seq) || [... 'brBR'].some((s, i) => seq.split(s).length - 1 !== (i < 2 ? n : 5))) return ''
  return red ? seq.replace(/[brBR]/g, x => ({ b: 'r', r: 'b', B: 'R', R: 'B' }[x]!)) : seq
}

