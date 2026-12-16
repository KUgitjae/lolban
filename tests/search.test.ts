import test from 'node:test'
import assert from 'node:assert/strict'
import { search } from '../lib/search.ts'
test('초성, 영문, 띄어쓰기', () => {
  const list = [{ name: '리 신', id: 'LeeSin', image: { full: '' }, tags: [] }]
  for (const q of ['ㄹㅅ', '리신', 'Lee Sin']) assert.equal(search(list, q).length, 1)
  assert.equal(search(list, '아리').length, 0)
})

