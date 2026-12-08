import test from 'node:test'
import assert from 'node:assert/strict'
import worker, { Room } from '../worker.js'

const config = {
  minutes: 1,
  wheels: ['a', 'b', 'c'].map((label) => ({ label, items: [label] })),
}

// In-memory binding implements the storage and activation boundary. Tests send
// real Requests through both handlers and can evict an object between actions.
function harness(t) {
  let now = 10000000
  t.mock.method(Date, 'now', () => now)
  const disk = new Map(),
    live = new Map(),
    alarms = new Map()
  const ROOMS = {
    idFromName: (code) => code,
    get(code) {
      if (live.has(code)) return live.get(code)
      let ready
      const room = new Room({
        blockConcurrencyWhile(fn) {
          ready = fn()
        },
        storage: {
          get: () => structuredClone(disk.get(code)),
          put: (_, value) => disk.set(code, structuredClone(value)),
          setAlarm: (time) => alarms.set(code, time),
          deleteAll: () => disk.delete(code),
        },
      })
      const stub = {
        async fetch(url, options) {
          await ready
          return room.fetch(new Request(url, options))
        },
        async alarm() {
          await ready
          return room.alarm()
        },
      }
      live.set(code, stub)
      return stub
    },
  }
  async function post(path, data, status = 200, headers = {}, signal) {
    const request = new Request('https://test.local/api/' + path, {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(data),
    })
    const response = await worker.fetch(request, { ROOMS })
    const result = await response.json()
    assert.equal(response.status, status, JSON.stringify(result))
    if (status !== 200) assert.ok(result.error)
    return result
  }
  return {
    post,
    create: () => post('create', { config }),
    join: (host, role, name, status) =>
      post(host.code + '/join', { role, name }, status),
    state: (m, status) => post(m.code + '/state', { token: m.token }, status),
    act: (m, type, data = {}, status) =>
      post(m.code + '/action', { token: m.token, type, ...data }, status),
    advance: (ms) => {
      now += ms
    },
    evict: () => live.clear(),
    alarm: (code) => ROOMS.get(code).alarm(),
    alarms,
    disk,
  }
}

test('reveal, pause, reload, resume and close at the exact server deadline', async (t) => {
  const { create, join, act, state, advance, evict } = harness(t)
  const h = await create()
  assert.match(h.code, /^\d{6}$/)
  const a = await join(h, 'player', 'Ada')
  await act(h, 'configure', { config: { ...config, minutes: 2 } })
  const roll = await act(h, 'spin')
  assert.equal(roll.phase, 'spinning')
  assert.deepEqual(roll.picks, ['a', 'b', 'c'])
  assert.equal(roll.start - roll.now, 5000)
  assert.equal(roll.end - roll.start, 120000)
  await act(h, 'spin', {}, 409)
  advance(4999)
  await act(a, 'update', { progress: 3 }, 409)
  advance(1)
  assert.equal((await state(a)).phase, 'running')
  await act(a, 'avatar', { avatar: 'e'.repeat(256) })
  await act(a, 'update', {
    progress: 74,
    note: 'Ready',
    url: 'https://example.com/demo',
  })
  advance(30000)
  assert.equal((await act(h, 'pause')).remaining, 90000)
  evict()
  advance(500000)
  const restored = await state(h)
  assert.equal(restored.phase, 'paused')
  assert.equal(restored.players[0].progress, 74)
  assert.equal(restored.players[0].avatar, 'e'.repeat(256))
  const resumed = await act(h, 'resume')
  assert.equal(resumed.end - resumed.now, 90000)
  advance(89999)
  await act(a, 'update', { progress: 100 })
  advance(1)
  await act(a, 'update', { progress: 50 }, 409)
  assert.equal((await state(a)).phase, 'judging')
  await join(h, 'player', 'Late', 409)
  await join(h, 'judge', 'Late judge')
})

test('private ranked ballots, revisions, unique places and clean replay', async (t) => {
  const { create, join, act, state, advance } = harness(t)
  const h = await create()
  const a = await join(h, 'player', 'Ada'),
    b = await join(h, 'player', 'Ben'),
    c = await join(h, 'player', 'Cal')
  const j = await join(h, 'judge', 'Jay'),
    k = await join(h, 'judge', 'Kay')
  await act(h, 'approve', { id: j.id })
  await act(j, 'vote', { ballot: [a.id] }, 409)
  await act(h, 'spin')
  advance(5000)
  await act(h, 'finish')
  await act(h, 'publish', {}, 409)
  await act(k, 'vote', { ballot: [b.id] }, 403)
  await act(h, 'approve', { id: k.id })
  await act(j, 'vote', { ballot: [a.id, a.id] }, 400)
  await act(j, 'vote', { ballot: [j.id] }, 400)
  await act(j, 'vote', { ballot: [c.id] })
  await act(j, 'vote', { ballot: [a.id, b.id, c.id] })
  await act(k, 'vote', { ballot: [b.id, a.id, c.id] })
  const before = await state(h)
  assert.deepEqual(before.results, [])
  assert.ok(before.judges.every((x) => x.voted && !x.ballot && !x.token))
  assert.ok(before.players.every((x) => !x.token))
  const final = await act(h, 'publish')
  assert.deepEqual(
    final.results.map((x) => [x.rank, x.score]),
    [
      [1, 5],
      [2, 5],
      [3, 2],
    ],
  )
  assert.deepEqual((await state(a)).results, final.results)
  await act(k, 'vote', { ballot: [c.id] }, 409)
  await act(h, 'reset')
  const next = await state(j)
  assert.equal(next.approved, true)
  assert.equal(next.phase, 'lobby')
  assert.deepEqual(next.ballot, [])
  assert.deepEqual(next.results, [])
  assert.deepEqual(next.picks, [])
  assert.equal(next.players.length, 3)
})

test('reject spoofing, unauthorized edits, invalid payloads and stale credentials', async (t) => {
  const { create, join, act, state, post, advance } = harness(t)
  const h = await create(),
    other = await create()
  await post('create', { config: { minutes: 0, wheels: [] } }, 400)
  await post('create', { config }, 403, { Origin: 'https://elsewhere.example' })
  await post('create', { config }, 415, { 'Content-Type': 'text/plain' })
  await post('create', { pad: 'a'.repeat(160001) }, 413)
  await post(h.code + '/create', { config }, 404)
  await join(h, 'host', 'Fake', 400)
  const a = await join(h, 'player', 'Ada')
  await join(h, 'judge', ' ada ', 409)
  await state({ ...a, code: other.code }, 401)
  await act(a, 'spin', { role: 'host' }, 403)
  await act(a, 'approve', { id: a.id }, 403)
  await act(a, 'avatar', { avatar: '<script>' }, 400)
  await act(h, 'spin')
  advance(5000)
  await act(a, 'update', { progress: 99, url: 'javascript:alert(1)' }, 400)
  await act(a, 'update', { progress: 101 }, 400)
  assert.equal((await state(a)).players[0].progress, 0)
  await act(h, 'remove', { id: a.id })
  await state(a, 401)
})

test('alarm tracks recent activity, then erases dormant rooms', async (t) => {
  const { create, join, state, advance, alarm, alarms, disk } = harness(t)
  const day = 86400000,
    h = await create()
  const first = alarms.get(h.code)
  advance(day)
  await join(h, 'player', 'Ada')
  advance(6 * day)
  await alarm(h.code)
  assert.equal(alarms.get(h.code), first + day)
  await state(h)
  advance(day)
  await alarm(h.code)
  assert.equal(disk.has(h.code), false)
  await state(h, 404)
})

test('rules survive reload, reach every role and default safely in old rooms', async (t) => {
  const { create, join, state, act, disk, evict } = harness(t)
  const h = await create()
  assert.deepEqual(h.config.rules, [])
  assert.equal(h.config.showRules, true)
  const player = await join(h, 'player', 'Pat')
  const judge = await join(h, 'judge', 'Jay')
  disk.get(h.code).config = structuredClone(config)
  evict()
  assert.deepEqual((await state(player)).config, h.config)
  const rules = Array(16).fill('x'.repeat(120))
  const updated = { ...h.config, rules, showRules: false }
  await act(h, 'configure', { config: updated })
  evict()
  for (const viewer of [h, player, judge]) {
    assert.deepEqual((await state(viewer)).config, updated)
  }
  for (const invalid of [
    { rules: [...rules, 'extra'] },
    { rules: ['x'.repeat(121)] },
    { rules: [123] },
    { rules: 'not an array' },
    { showRules: 'false' },
  ]) {
    await act(h, 'configure', { config: { ...config, ...invalid } }, 400)
  }
  assert.deepEqual((await state(h)).config, updated)
})

test('only the host can toggle rule visibility in every phase', async (t) => {
  const { create, join, state, act, advance } = harness(t)
  const h = await create()
  const p = await join(h, 'player', 'Pat')
  const j = await join(h, 'judge', 'Jay')
  await act(h, 'approve', { id: j.id })
  await act(j, 'visibility', { showRules: false }, 403)
  await act(p, 'visibility', { showRules: false }, 403)
  await act(h, 'visibility', { showRules: 1 }, 400)
  let showRules = true
  async function toggle(phase) {
    showRules = !showRules
    assert.equal((await act(h, 'visibility', { showRules })).phase, phase)
    assert.equal((await state(p)).config.showRules, showRules)
  }
  await toggle('lobby')
  await act(h, 'spin')
  await toggle('spinning')
  advance(5000)
  await toggle('running')
  await act(h, 'pause')
  await toggle('paused')
  await act(h, 'finish')
  await toggle('judging')
  await act(j, 'vote', { ballot: [p.id] })
  await act(h, 'publish')
  await toggle('results')
})

const turn = () => new Promise((resolve) => setImmediate(resolve))

test('long polls wake on writes, recheck removed sessions and reject stale versions immediately', async (t) => {
  const { create, join, act, post, state, evict } = harness(t)
  const h = await create()
  const p = await join(h, 'player', 'Pat')
  const poll = (m, status) =>
    post(
      h.code + '/state',
      { token: m.token, wait: true, version: m.version },
      status,
    )
  assert.equal((await poll(h)).version, p.version)
  evict()
  assert.equal((await state(h)).version, p.version)
  const waiting = poll(p)
  await turn()
  const changed = await act(h, 'visibility', { showRules: false })
  const result = await waiting
  assert.notEqual(result.version, p.version)
  assert.equal(result.version, changed.version)
  assert.equal(result.config.showRules, false)
  const removed = poll(result, 401)
  await turn()
  await act(h, 'remove', { id: p.id })
  await removed
})

test('long polls clean up on timeout, reveal, deadline and early wake', async (t) => {
  const { create, act, post, advance } = harness(t)
  const timers = new Map()
  t.mock.method(globalThis, 'setTimeout', (fn, ms) => {
    timers.set(fn, ms)
    return fn
  })
  t.mock.method(globalThis, 'clearTimeout', (fn) => timers.delete(fn))
  const h = await create()
  const poll = (m) =>
    post(h.code + '/state', { token: h.token, wait: true, version: m.version })
  async function after(m, ms) {
    const pending = poll(m)
    await turn()
    assert.deepEqual([...timers.values()], [ms])
    advance(ms)
    const [fire] = timers.keys()
    fire()
    const result = await pending
    assert.equal(timers.size, 0)
    return result
  }
  assert.equal((await after(h, 20000)).version, h.version)
  const early = poll(h)
  await turn()
  const spin = await act(h, 'spin')
  assert.equal((await early).version, spin.version)
  assert.equal(timers.size, 0)
  const running = await after(spin, 5000)
  assert.equal(running.phase, 'running')
  assert.notEqual(running.version, spin.version)
  advance(59000)
  const judging = await after(running, 1000)
  assert.equal(judging.phase, 'judging')
  assert.notEqual(judging.version, running.version)
})

test('pending polls are bounded and abort frees a waiting slot', async (t) => {
  const { create, act, post } = harness(t)
  const h = await create()
  const poll = (signal) =>
    post(
      h.code + '/state',
      { token: h.token, wait: true, version: h.version },
      200,
      {},
      signal,
    )
  const controller = new AbortController()
  const first = poll(controller.signal)
  const pending = Array.from({ length: 383 }, () => poll())
  await turn()
  assert.equal((await poll()).version, h.version)
  controller.abort()
  assert.equal((await first).version, h.version)
  pending.push(poll())
  await turn()
  const changed = await act(h, 'spin')
  const results = await Promise.all(pending)
  assert.ok(results.every((r) => r.version === changed.version))
})

test('review votes are revisable, ties keep, and only approved members decide', async (t) => {
  const { create, join, act, state, advance } = harness(t)
  const h = await create(),
    p = await join(h, 'player', 'Pat'),
    j = await join(h, 'judge', 'Jay')
  await act(h, 'configure', {
    config: { ...config, graceSeconds: 20, interpret: true },
  })
  const spin = await act(h, 'spin')
  const { drawId } = spin
  assert.equal(spin.reviewEnd, spin.start + 20000)
  assert.equal(spin.end, spin.reviewEnd + 60000)
  await act(h, 'interpret', {
    drawId,
    text: 'Sell a tiny business to local bakers.',
  })
  await act(p, 'interpret', { drawId, text: 'No.' }, 403)
  await act(h, 'interpret', { drawId, text: 'x'.repeat(321) }, 400)
  await act(p, 'decide', { drawId, choice: 'keep' }, 409)
  advance(5000)
  assert.equal((await state(h)).phase, 'review')
  await act(p, 'update', { progress: 1 }, 409)
  await act(j, 'decide', { drawId, choice: 'keep' }, 403)
  await act(h, 'approve', { id: j.id })
  await act(j, 'decide', { drawId, choice: 'reroll' })
  await act(h, 'remove', { id: j.id })
  await act(h, 'decide', { drawId, choice: 'reroll' })
  await act(p, 'decide', { drawId, choice: 'reroll' })
  const changed = await act(p, 'decide', { drawId, choice: 'keep' })
  assert.deepEqual(changed.review, {
    keep: 1,
    reroll: 1,
    voted: 2,
    eligible: 2,
    mine: 'keep',
  })
  advance(20000)
  await act(h, 'reroll', { drawId }, 409)
  const running = await state(h)
  assert.equal(running.phase, 'running')
  assert.deepEqual(running.lastReview, {
    keep: 1,
    reroll: 1,
    voted: 2,
    eligible: 2,
    outcome: 'keep',
    override: false,
  })
  assert.equal(running.drawId, drawId)
  assert.equal(running.interpretation, 'Sell a tiny business to local bakers.')
  assert.equal(running.end - running.now, 60000)
  await act(h, 'interpret', { drawId, text: '<b>bad output</b>' }, 400)
  await act(p, 'original', { drawId }, 403)
  await act(h, 'original', { drawId })
  assert.equal((await state(p)).interpretation, '')
  await act(
    h,
    'interpret',
    { drawId, text: 'Sell a tiny business to local bakers.' },
    409,
  )
})

test('concurrent review alarms and reads reroll exactly once, stale draw actions fail', async (t) => {
  const { create, join, act, state, advance, alarm, alarms, evict } = harness(t)
  const h = await create(),
    p = await join(h, 'player', 'Pat')
  await act(h, 'configure', {
    config: { ...config, graceSeconds: 10, interpret: true },
  })
  const first = await act(h, 'spin')
  assert.equal(alarms.get(h.code), first.reviewEnd)
  advance(5000)
  await act(h, 'interpret', {
    drawId: first.drawId,
    text: 'Sell a tiny business to local bakers.',
  })
  await act(p, 'decide', { drawId: first.drawId, choice: 'reroll' })
  evict()
  advance(10000)
  const [a, b] = await Promise.all([
    state(h),
    state(p),
    alarm(h.code),
    alarm(h.code),
  ])
  assert.equal(a.phase, 'spinning')
  assert.notEqual(a.drawId, first.drawId)
  assert.equal(a.drawId, b.drawId)
  assert.deepEqual(a.lastReview, {
    keep: 0,
    reroll: 1,
    voted: 1,
    eligible: 2,
    outcome: 'reroll',
    override: false,
  })
  assert.equal(a.start, first.reviewEnd + 5000)
  assert.equal(a.interpretation, '')
  assert.deepEqual(a.review, {
    keep: 0,
    reroll: 0,
    voted: 0,
    eligible: 2,
    mine: null,
  })
  assert.equal(alarms.get(h.code), a.reviewEnd)
  advance(5000)
  for (const type of ['decide', 'proceed', 'reroll', 'interpret']) {
    await act(
      h,
      type,
      { drawId: first.drawId, choice: 'keep', text: 'Stale' },
      409,
    )
  }
  await act(p, 'proceed', { drawId: a.drawId }, 403)
  const third = await act(h, 'reroll', { drawId: a.drawId })
  advance(6000)
  const run = await act(h, 'proceed', { drawId: third.drawId })
  assert.equal(run.phase, 'running')
  assert.equal(run.end, run.now + 60000)
  assert.deepEqual(third.lastReview, {
    keep: 0,
    reroll: 0,
    voted: 0,
    eligible: 2,
    outcome: 'reroll',
    override: true,
  })
  assert.deepEqual(run.lastReview, {
    keep: 0,
    reroll: 0,
    voted: 0,
    eligible: 2,
    outcome: 'keep',
    override: true,
  })
  assert.equal(run.reviewEnd, run.now)
})

test('a sleeping room catches up to both missed reviews and the original deadline', async (t) => {
  const { create, act, state, advance, evict, alarm } = harness(t)
  const h = await create()
  await act(h, 'configure', { config: { ...config, graceSeconds: 5 } })
  const first = await act(h, 'spin')
  advance(5000)
  await act(h, 'decide', { drawId: first.drawId, choice: 'reroll' })
  evict()
  advance(200000)
  await alarm(h.code)
  const final = await state(h)
  assert.notEqual(final.drawId, first.drawId)
  assert.equal(final.phase, 'judging')
  assert.deepEqual(final.lastReview, {
    keep: 0,
    reroll: 0,
    voted: 0,
    eligible: 1,
    outcome: 'keep',
    override: false,
  })
  assert.equal(final.end, first.reviewEnd + 5000 + 5000 + 60000)
  assert.deepEqual((await act(h, 'publish')).results, [])
})

test('manual entries are shared, cannot log in, and ballots track judge and roster changes', async (t) => {
  const { create, join, act, state, advance, post } = harness(t)
  const h = await create(),
    j = await join(h, 'judge', 'Jay'),
    p = await join(h, 'player', 'Pat')
  const { drawId } = await act(h, 'spin')
  await act(h, 'interpret', { drawId, text: 'Disabled' }, 409)
  advance(65000)
  assert.equal((await state(h)).canJudge, true)
  await act(p, 'writeIn', { name: 'Fake' }, 403)
  await act(j, 'writeIn', { name: 'Fake' }, 403)
  const added = await act(h, 'writeIn', { name: 'Sam' })
  const sam = added.players.find((x) => x.manual)
  assert.equal(sam.name, 'Sam')
  assert.equal(added.review.eligible, 2)
  assert.equal(added.lastReview, null)
  await post(h.code + '/state', { token: null }, 401)
  await post(h.code + '/state', {}, 401)
  await act(h, 'writeIn', { name: ' sam ' }, 409)
  await act(h, 'vote', { drawId: 'stale', ballot: [sam.id] }, 409)
  assert.equal(
    (await act(h, 'vote', { drawId, ballot: [sam.id] })).voteCount,
    1,
  )
  const approved = await act(h, 'approve', { id: j.id })
  assert.equal(approved.canJudge, false)
  assert.equal(approved.voteCount, 0)
  assert.deepEqual(approved.ballot, [])
  await act(h, 'vote', { ballot: [p.id] }, 403)
  await act(j, 'writeIn', { name: 'Jo' })
  await act(j, 'vote', { ballot: [p.id, sam.id] })
  await act(h, 'remove', { id: p.id })
  assert.deepEqual((await state(j)).ballot, [sam.id])
  const removed = await act(h, 'remove', { id: j.id })
  assert.equal(removed.canJudge, true)
  assert.equal(removed.voteCount, 0)
  await act(h, 'publish', {}, 409)
  await act(h, 'vote', { ballot: [sam.id] })
  assert.equal((await act(h, 'publish')).results[0].id, sam.id)
  const next = await act(h, 'reset')
  assert.deepEqual(next.players, [])
  assert.equal(next.voteCount, 0)
})

test('dictionary draws use distinct words and validate review configuration', async (t) => {
  const { create, act } = harness(t)
  const h = await create()
  for (const invalid of [
    { graceSeconds: -1 },
    { graceSeconds: 121 },
    { graceSeconds: 1.5 },
    { interpret: 1 },
  ]) {
    await act(h, 'configure', { config: { ...config, ...invalid } }, 400)
  }
  const wheels = config.wheels.map(({ label }) => ({
    label,
    source: 'dictionary',
    items: [],
  }))
  await act(h, 'configure', {
    config: { ...config, wheels, graceSeconds: 120 },
  })
  const spin = await act(h, 'spin')
  assert.equal(new Set(spin.picks).size, 3)
  assert.ok(
    spin.picks.every((word) => typeof word === 'string' && word.length > 0),
  )
  assert.deepEqual(spin.config.wheels, wheels)
})

test('legacy timed rooms retain their deadline, tokens and picks without a review', async (t) => {
  const { create, act, state, disk, evict, advance } = harness(t)
  const h = await create()
  const first = await act(h, 'spin')
  const old = disk.get(h.code)
  old.config = structuredClone(config)
  for (const key of ['reviewEnd', 'reviewPending', 'interpretation', 'drawId'])
    delete old[key]
  evict()
  advance(5000)
  const active = await state(h)
  assert.equal(active.phase, 'running')
  assert.equal(active.end, first.end)
  assert.deepEqual(active.picks, first.picks)
  assert.equal(active.config.graceSeconds, 0)
  assert.equal(active.reviewEnd, active.start)
  assert.equal(active.lastReview, null)
  assert.ok(active.drawId)
  await act(h, 'finish')
  const added = await act(h, 'writeIn', {
    drawId: active.drawId,
    name: 'Offline',
  })
  await act(h, 'vote', { drawId: active.drawId, ballot: [added.players[0].id] })
  assert.equal((await act(h, 'publish')).results[0].score, 3)
})

test('a waiting review client receives the committed reroll at the boundary', async (t) => {
  const { create, act, state, advance, post } = harness(t)
  const h = await create()
  await act(h, 'configure', { config: { ...config, graceSeconds: 4 } })
  const { drawId } = await act(h, 'spin')
  advance(5000)
  const voted = await act(h, 'decide', { drawId, choice: 'reroll' })
  let fire
  t.mock.method(globalThis, 'setTimeout', (fn, ms) => {
    assert.equal(ms, 4000)
    fire = fn
  })
  const waiting = post(h.code + '/state', {
    token: h.token,
    version: voted.version,
    wait: true,
  })
  await turn()
  advance(4000)
  fire()
  const next = await waiting
  assert.equal(next.phase, 'spinning')
  assert.notEqual(next.drawId, drawId)
  assert.equal(next.version, (await state(h)).version)
})

test('review turnout follows membership until the host closes it, then survives roster changes and reload', async (t) => {
  const { create, join, act, state, advance, evict } = harness(t)
  const h = await create()
  await act(h, 'configure', { config: { ...config, graceSeconds: 20 } })
  const { drawId } = await act(h, 'spin')
  advance(5000)
  const p = await join(h, 'player', 'Pat')
  const j = await join(h, 'judge', 'Jay')
  assert.deepEqual(j.review, {
    eligible: 2,
    voted: 0,
    keep: 0,
    reroll: 0,
    mine: null,
  })
  assert.equal(j.lastReview, null)
  const approved = await act(h, 'approve', { id: j.id })
  assert.equal(approved.review.eligible, 3)
  await act(h, 'decide', { choice: 'keep', drawId })
  await act(p, 'decide', { choice: 'keep', drawId })
  await act(p, 'decide', { choice: 'reroll', drawId })
  await act(j, 'decide', { choice: 'reroll', drawId })
  const all = await state(j)
  assert.deepEqual(all.review, {
    eligible: 3,
    voted: 3,
    keep: 1,
    reroll: 2,
    mine: 'reroll',
  })
  const removed = await act(h, 'remove', { id: j.id })
  assert.deepEqual(removed.review, {
    eligible: 2,
    voted: 2,
    keep: 1,
    reroll: 1,
    mine: 'keep',
  })
  await act(h, 'decide', { choice: 'reroll', drawId })
  const run = await act(h, 'proceed', { drawId })
  const frozen = {
    eligible: 2,
    voted: 2,
    keep: 0,
    reroll: 2,
    outcome: 'keep',
    override: true,
  }
  assert.deepEqual(run.lastReview, frozen)
  await act(h, 'remove', { id: p.id })
  await act(h, 'pause')
  const late = await join(h, 'player', 'Lee')
  await join(h, 'player', 'Kim')
  evict()
  const paused = await state(late)
  assert.deepEqual(paused.lastReview, frozen)
  assert.deepEqual(paused.review, {
    eligible: 2,
    voted: 2,
    keep: 0,
    reroll: 2,
    mine: null,
  })
  const next = await act(h, 'reset')
  assert.equal(next.lastReview, null)
  assert.deepEqual(next.review, {
    eligible: 3,
    voted: 0,
    keep: 0,
    reroll: 0,
    mine: null,
  })
})

test('early teams survive rerolls, reload, late joins and individual removals', async (t) => {
  const { post, join, act, state, advance, evict } = harness(t)
  const h = await post('create', {
    config: { ...config, teams: 'before', graceSeconds: 10 },
  })
  const seats = []
  for (let i = 0; i < 17; i++) seats.push(await join(h, 'player', 'P' + i))
  const judge = await join(h, 'judge', 'Judge')
  await act(h, 'approve', { id: judge.id })
  const first = await act(h, 'spin')
  const teams = first.players.map((p) => p.team)
  assert.deepEqual(
    [...new Set(teams)].map((n) => teams.filter((x) => x === n).length).sort(),
    [2, 2, 2, 2, 2, 2, 2, 3],
  )
  advance(5000)
  const reroll = await act(h, 'reroll', { drawId: first.drawId })
  evict()
  assert.deepEqual(
    (await state(judge)).players.map((p) => p.team),
    teams,
  )
  const late = await join(h, 'player', 'Late')
  assert.ok(late.players.at(-1).team)
  advance(5000)
  await act(h, 'proceed', { drawId: reroll.drawId })
  await act(seats[0], 'update', { progress: 50 })
  await act(h, 'finish')
  const id = 'team-' + teams[0]
  await act(judge, 'vote', { ballot: [seats[0].id] }, 400)
  await act(judge, 'vote', { ballot: [id] })
  await act(h, 'remove', { id: seats[0].id })
  assert.deepEqual((await state(judge)).ballot, [id])
  const results = await act(h, 'publish')
  assert.equal(results.results.length, 8)
  assert.deepEqual(results.results[0], { id, rank: 1, score: 3 })
  assert.ok((await act(h, 'reset')).players.every((p) => !p.team))
})

test('late teams form only on lock, including zero grace and delayed alarms', async (t) => {
  const { post, join, act, state, advance, evict, alarm } = harness(t)
  for (const mode of ['zero', 'timeout', 'override']) {
    const h = await post('create', {
      config: {
        ...config,
        teams: 'after',
        graceSeconds: mode === 'zero' ? 0 : 10,
      },
    })
    const a = await join(h, 'player', 'A')
    const spin = await act(h, 'spin')
    assert.ok(!spin.players[0].team)
    if (mode !== 'zero') {
      advance(5000)
      await act(a, 'decide', { choice: 'reroll', drawId: spin.drawId })
      advance(15000)
      const next = await state(a)
      assert.equal(next.phase, 'review')
      assert.ok(!next.players[0].team)
      await join(h, 'player', 'B')
      if (mode === 'override') await act(h, 'proceed', { drawId: next.drawId })
    }
    advance(10000)
    await alarm(h.code)
    evict()
    const locked = await state(a)
    assert.equal(locked.phase, 'running')
    assert.ok(locked.players.every((p) => p.team === 1))
    if (mode === 'zero') assert.equal(locked.lastReview, null)
  }
})

test('inverted ballots give three distinct places that survive reload', async (t) => {
  const { create, join, act, state, advance, evict } = harness(t)
  const h = await create()
  const a = await join(h, 'player', 'A')
  const b = await join(h, 'player', 'B')
  const c = await join(h, 'player', 'C')
  const j = await join(h, 'judge', 'J')
  const k = await join(h, 'judge', 'K')
  for (const judge of [j, k]) await act(h, 'approve', { id: judge.id })
  await act(h, 'spin')
  advance(5000)
  await act(h, 'finish')
  await act(j, 'vote', { ballot: [a.id, b.id, c.id] })
  await act(k, 'vote', { ballot: [c.id, b.id, a.id] })
  const { results } = await act(h, 'publish')
  assert.deepEqual(
    results.map((r) => r.rank),
    [1, 2, 3],
  )
  assert.deepEqual(
    results.map((r) => r.score),
    [4, 4, 4],
  )
  assert.equal(results[2].id, b.id)
  assert.deepEqual(
    new Set(results.map((r) => r.id)),
    new Set([a.id, b.id, c.id]),
  )
  evict()
  for (const viewer of [h, a, j, k])
    assert.deepEqual((await state(viewer)).results, results)
})

test('late links lose ties, preserve progress and close at publication', async (t) => {
  const { create, join, act, state, advance, evict } = harness(t)
  const h = await create()
  const [a, b, c] = await Promise.all(
    ['A', 'B', 'C'].map((name) => join(h, 'player', name)),
  )
  const j = await join(h, 'judge', 'J')
  const k = await join(h, 'judge', 'K')
  for (const judge of [j, k]) await act(h, 'approve', { id: judge.id })
  await act(h, 'spin')
  advance(5000)
  await act(b, 'update', { progress: 40, url: 'https://example.org' })
  advance(60000)
  await act(b, 'update', { url: 'https://example.org/' })
  await act(a, 'update', { url: 'javascript:alert(1)' }, 400)
  await act(a, 'update', {
    url: 'https://example.org/a',
    progress: 100,
    note: 'late',
  })
  await act(a, 'update', { url: '' }, 409)
  evict()
  const players = (await state(j)).players
  assert.equal(players.find((p) => p.id === b.id).late, false)
  const late = players.find((p) => p.id === a.id)
  assert.equal(late.late, true)
  assert.equal(late.progress, 0)
  assert.equal(late.note, '')
  await act(j, 'vote', { ballot: [a.id, b.id, c.id] })
  await act(k, 'vote', { ballot: [c.id, b.id, a.id] })
  assert.deepEqual(
    (await act(h, 'publish')).results.map((r) => r.id),
    [c.id, b.id, a.id],
  )
  await act(a, 'update', { url: 'https://example.org/change' }, 409)
  assert.ok((await act(h, 'reset')).players.every((p) => !p.late))
})
