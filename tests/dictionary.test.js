import test from 'node:test'
import assert from 'node:assert/strict'
import { chunks, count, size } from '../dictionary/words.js'
import { randomWord } from '../dictionary.js'

test('dictionary contains the entire pinned list in strict order', () => {
  assert.equal(count, 274137)
  const words = chunks.join(' ').split(' ')
  assert.equal(words.length, count)
  for (let i = 0; i < count; i++) {
    assert.match(words[i], /^[a-z]+$/)
    if (i) assert.ok(words[i] > words[i - 1])
    if (i % size === 0 || i % size === size - 1 || i === count - 1)
      assert.equal(
        randomWord((n) => {
          assert.equal(n, count)
          return i
        }),
        words[i],
      )
  }
})
test('each exclusion removes one position, including block edges and mixed case', () => {
  const words = chunks.join(' ').split(' ')
  const excluded = new Set([
    words[0],
    words[0].toUpperCase(),
    words[size - 1],
    words[size],
    words.at(-1),
    'not a dictionary word',
  ])
  const remaining = words.filter((w) => !excluded.has(w))
  for (const i of [0, 1, size - 3, size - 2, size - 1, remaining.length - 1])
    assert.equal(
      randomWord((n) => {
        assert.equal(n, count - 4)
        return i
      }, excluded),
      remaining[i],
    )
})
