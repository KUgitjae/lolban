import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultMembers, seedMembers } from '../lib/members.ts'

test('새 브라우저 기본 10명과 기존 멤버 중복 방지, 삭제 유지', () => {
  const fresh = seedMembers([])
  assert.equal(new Set(fresh).size, 10)
  assert.deepEqual(fresh, defaultMembers)
  const saved = ['Other#001', fresh[1].toUpperCase()]
  const merged = seedMembers(saved)
  assert.equal(merged.length, 11)
  assert.deepEqual(merged.slice(0,2), saved)
  assert.deepEqual(seedMembers(merged.slice(0,8),true),merged.slice(0,8))
  assert.deepEqual(seedMembers([],true),[])
})
