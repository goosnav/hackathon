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

test('private ranked ballots, revisions, shared first place and clean replay', async (t) => {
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
      [1, 5],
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
  const updated = { ...config, rules, showRules: false }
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
    post(h.code + '/state', { token: m.token, wait: true, version: m.version }, status)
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
