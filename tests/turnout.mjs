// Exercise concurrent votes through the public room API.
import assert from 'node:assert/strict'
import { defaultConfig } from '../public/reels.js'
const base = process.env.BASE_URL || 'http://localhost:8787'
async function post(path, body) {
  const response = await fetch(base + '/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  })
  const raw = await response.text()
  assert.match(
    response.headers.get('content-type') || '',
    /application\/json/,
    `HTTP ${response.status} on ${path}: ${raw.match(/<title>(.*?)<\/title>/)?.[1] || 'unexpected response'}`,
  )
  const result = JSON.parse(raw)
  assert.equal(response.status, 200, result.error)
  return result
}
const host = await post('create', {
  config: { ...defaultConfig, graceSeconds: 60 },
})
const room = (path, body) => post(host.code + '/' + path, body)
const act = (member, type, fields = {}) =>
  room('action', { token: member.token, type, ...fields })
const players = await Promise.all(
  Array.from({ length: 16 }, (_, i) =>
    room('join', { role: 'player', name: 'Player ' + i }),
  ),
)
const judge = await room('join', { role: 'judge', name: 'Approved' })
const pending = await room('join', { role: 'judge', name: 'Pending' })
await act(host, 'approve', { id: judge.id })
const { drawId, version } = await act(host, 'spin')
const opened = await room('state', { token: host.token, wait: true, version })
assert.equal(opened.phase, 'review')
assert.equal(opened.review.eligible, 18)
const vote = (person, choice) => act(person, 'decide', { choice, drawId })
await Promise.all([
  ...players.map((p, i) => vote(p, i < 10 ? 'keep' : 'reroll')),
  vote(judge, 'reroll'),
  vote(host, 'keep'),
])
const read = (member) => room('state', { token: member.token })
assert.deepEqual((await read(host)).review, {
  keep: 11,
  reroll: 7,
  voted: 18,
  eligible: 18,
  mine: 'keep',
})
await Promise.all(players.slice(0, 2).map((p) => vote(p, 'reroll')))
for (const person of [host, ...players, judge, pending]) {
  const { review } = await read(person)
  assert.equal(review.keep, 9)
  assert.equal(review.reroll, 9)
  assert.equal(review.voted, 18)
  assert.equal(review.eligible, 18)
}
await act(host, 'proceed', { drawId })
const after = await room('join', { role: 'player', name: 'Late arrival' })
assert.deepEqual(after.lastReview, {
  keep: 9,
  reroll: 9,
  voted: 18,
  eligible: 18,
  outcome: 'keep',
  override: true,
})
console.log(
  '18 simultaneous voters, two changes, pending judge exclusion, agreement across 19 sessions and frozen turnout passed.',
)
