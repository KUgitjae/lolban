import type { Candidate } from './suggestions.ts'

export function profileCandidate(name: unknown, tag: unknown, icon: unknown, level: unknown, source: string): Candidate | undefined {
  if (typeof name !== 'string' || typeof tag !== 'string' ||
      !/^[^#\r\n]{2,30}$/u.test(name) || !/^[\p{L}\d]{2,10}$/u.test(tag)) return
  const number = (x: unknown) => typeof x === 'number' && Number.isSafeInteger(x) && x >= 0 ? x : undefined
  return { id: name + '#' + tag, icon: number(icon), level: number(level), source }
}
