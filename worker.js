// Each room owns its clock and membership. Only this Worker can call the
// object's internal create endpoint. The public route always assigns the code.
const WEEK = 7 * 86400000
const MAX_BODY = 160000
const blank = '0'.repeat(256)
class Problem extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}
function check(ok, message, status = 400) {
  if (!ok) throw new Problem(message, status)
}
function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}
function failure(error) {
  if (error instanceof Problem)
    return json({ error: error.message }, error.status)
  return json({ error: 'Room unavailable. Please try again.' }, 503)
}
function randomIndex(size) {
  const limit = 2 ** 32 - (2 ** 32 % size)
  let n
  do {
    n = crypto.getRandomValues(new Uint32Array(1))[0]
  } while (n >= limit)
  return n % size
}
function field(value, label, max, required = true) {
  check(typeof value === 'string', 'Enter ' + label + '.')
  value = value.trim()
  check(!required || value, 'Enter ' + label + '.')
  check(
    value.length <= max,
    label + ' must be ' + max + ' characters or fewer.',
  )
  return value
}
function config(input) {
  check(
    Number.isFinite(input?.minutes) &&
      input.minutes >= 0.05 &&
      input.minutes <= 1440,
    'Choose a duration from 0.05 to 1440 minutes.',
  )
  check(
    Array.isArray(input.wheels) && input.wheels.length === 3,
    'Set up three reels.',
  )
  const { rules = [], showRules = true } = input
  check(Array.isArray(rules) && rules.length <= 16, 'Enter up to 16 rules.')
  check(typeof showRules === 'boolean', 'Choose whether to show the rules.')
  return {
    minutes: input.minutes,
    rules: rules.map((rule) => field(rule, 'Rule', 120)),
    showRules,
    wheels: input.wheels.map((w) => {
      const label = field(w?.label, 'Reel name', 32)
      check(
        Array.isArray(w.items) && w.items.length >= 1 && w.items.length <= 100,
        'Give each reel 1 to 100 entries.',
      )
      return {
        label,
        items: w.items.map((item) => field(item, 'Reel entry', 100)),
      }
    }),
  }
}
function avatar(value) {
  check(
    typeof value === 'string' && /^[a-f0-9]{256}$/i.test(value),
    'Invalid portrait.',
  )
  return value.toLowerCase()
}
function link(value) {
  if (!value) return ''
  let url
  try {
    url = new URL(value)
  } catch {}
  check(
    url &&
      ['https:', 'http:'].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      url.href.length <= 2048,
    'Enter a valid http or https project link.',
  )
  return url.href
}
function freshRound(room) {
  Object.assign(room, {
    phase: 'lobby',
    start: null,
    end: null,
    remaining: null,
    picks: [],
  })
  for (const member of room.members) {
    if (member.role === 'player')
      Object.assign(member, { progress: 0, note: '', url: '' })
    if (member.role === 'judge') member.ballot = []
  }
}
// Compute time boundaries on every request, including writes. A suspended host
// tab or a sleeping Durable Object cannot extend the submission deadline.
function phaseAt(room, now) {
  if (room.phase !== 'timed') return room.phase
  return now < room.start ? 'spinning' : now < room.end ? 'running' : 'judging'
}
function member(role, name, picture) {
  return {
    role,
    name,
    avatar: picture,
    id: crypto.randomUUID(),
    token: crypto.randomUUID(),
    approved: role !== 'judge',
    ...(role === 'judge' ? { ballot: [] } : { progress: 0, note: '', url: '' }),
  }
}
function join(room, data, now) {
  const { role } = data
  check(role === 'player' || role === 'judge', 'Join as a player or judge.')
  const phase = phaseAt(room, now)
  check(
    phase !== 'results' && (phase !== 'judging' || role === 'judge'),
    'Entry has closed for this round.',
    409,
  )
  check(room.members.length <= 128, 'This room is full.', 409)
  const name = field(data.name, 'Display name', 32)
  check(
    !room.members.some((m) => m.name.toLowerCase() === name.toLowerCase()),
    'That name is taken.',
    409,
  )
  const me = member(role, name, avatar(data.avatar ?? blank))
  room.members.push(me)
  return me
}
function act(room, me, data, now) {
  const phase = phaseAt(room, now)
  const during = (...allowed) =>
    check(
      allowed.includes(phase),
      'That action is unavailable during this phase.',
      409,
    )
  const requireRole = (role) =>
    check(me.role === role && me.approved, 'Permission denied.', 403)
  switch (data.type) {
    case 'avatar':
      me.avatar = avatar(data.avatar)
      return
    case 'update':
      requireRole('player')
      during('running')
      check(
        Number.isInteger(data.progress) &&
          data.progress >= 0 &&
          data.progress <= 100,
        'Choose progress from 0 to 100.',
      )
      me.progress = data.progress
      me.note = field(data.note ?? me.note, 'Update', 240, false)
      me.url = link(field(data.url ?? me.url, 'Project link', 2048, false))
      return
    case 'vote': {
      requireRole('judge')
      during('judging')
      const b = data.ballot
      check(
        Array.isArray(b) &&
          b.length >= 1 &&
          b.length <= 3 &&
          new Set(b).size === b.length &&
          b.every((id) =>
            room.members.some((m) => m.role === 'player' && m.id === id),
          ),
        'Rank one to three different players.',
      )
      me.ballot = b
      return
    }
  }
  requireRole('host')
  switch (data.type) {
    case 'visibility':
      check(
        typeof data.showRules === 'boolean',
        'Choose whether to show the rules.',
      )
      room.config.showRules = data.showRules
      break
    case 'configure':
      during('lobby')
      room.config = config(data.config)
      break
    case 'spin':
      during('lobby')
      room.picks = room.config.wheels.map(
        (w) => w.items[randomIndex(w.items.length)],
      )
      room.start = now + 5000
      room.end = room.start + Math.round(room.config.minutes * 60000)
      room.phase = 'timed'
      break
    case 'pause':
      during('running')
      room.remaining = room.end - now
      room.phase = 'paused'
      break
    case 'resume':
      during('paused')
      room.end = now + room.remaining
      room.remaining = null
      room.phase = 'timed'
      break
    case 'finish':
      during('running', 'paused')
      room.end = now
      room.remaining = null
      room.phase = 'judging'
      break
    case 'approve':
    case 'remove': {
      during('lobby', 'spinning', 'running', 'paused', 'judging')
      const target = room.members.find(
        (m) => m.id === data.id && m.role !== 'host',
      )
      check(target, 'Member no longer in this room.', 409)
      if (data.type === 'approve') {
        check(target.role === 'judge', 'Select a judge.')
        target.approved = true
      } else {
        room.members = room.members.filter((m) => m !== target)
        for (const judge of room.members.filter((m) => m.role === 'judge')) {
          judge.ballot = judge.ballot.filter((id) => id !== target.id)
        }
      }
      break
    }
    case 'publish':
      during('judging')
      check(
        room.members.some((m) => m.ballot?.length),
        'Wait for at least one vote.',
        409,
      )
      room.phase = 'results'
      break
    case 'reset':
      freshRound(room)
      break
    default:
      throw new Problem('Unknown action.', 400)
  }
}
function scores(room) {
  const rows = room.members
    .filter((m) => m.role === 'player')
    .map(({ id }) => ({ id, score: 0 }))
  for (const judge of room.members.filter(
    (m) => m.role === 'judge' && m.approved,
  )) {
    judge.ballot.forEach((id, i) => {
      rows.find((r) => r.id === id).score += 3 - i
    })
  }
  rows.sort((a, b) => b.score - a.score)
  rows.forEach((row, i) => {
    row.rank = rows[i - 1]?.score === row.score ? rows[i - 1].rank : i + 1
  })
  return rows
}
function versionAt(room, now) {
  return (room.revision ?? 0) + '/' + phaseAt(room, now)
}
function activeRoom(room, now) {
  check(room && room.expires > now, 'Room not found. Check the six digits.', 404)
  return room
}
function session(room, token) {
  const member = room.members.find((m) => m.token === token)
  check(member, 'Session ended. Join the room again.', 401)
  return member
}
function view(room, me, now) {
  const { code, config, picks, start, end, remaining } = room
  const { id, token, role, approved } = me
  const phase = phaseAt(room, now)
  const players = room.members
    .filter((m) => m.role === 'player')
    .map(({ id, name, avatar, progress, note, url }) => ({
      id,
      name,
      avatar,
      progress,
      note,
      url,
    }))
  const judges = room.members
    .filter((m) => m.role === 'judge')
    .map(({ id, name, avatar, approved, ballot }) => ({
      id,
      name,
      avatar,
      approved,
      voted: ballot.length > 0,
    }))
  return {
    code,
    config: { rules: [], showRules: true, ...config },
    picks,
    start,
    end,
    remaining,
    id,
    token,
    role,
    approved,
    phase,
    version: versionAt(room, now),
    now,
    players,
    judges,
    ballot: me.ballot || [],
    results: phase === 'results' ? scores(room) : [],
  }
}
export class Room {
  constructor(ctx) {
    this.ctx = ctx
    this.waiters = new Set()
    ctx.blockConcurrencyWhile(async () => {
      this.room = await ctx.storage.get('room')
    })
  }
  wake() {
    for (const resolve of this.waiters) resolve()
  }
  async wait(room, now, signal) {
    const phase = phaseAt(room, now)
    const boundary =
      phase === 'spinning' ? room.start : phase === 'running' ? room.end : Infinity
    const delay = Math.min(20000, boundary - now, room.expires - now)
    let timer, done
    try {
      // Yield outside storage transactions so writes can wake all listeners.
      await new Promise((resolve) => {
        done = resolve
        this.waiters.add(done)
        timer = setTimeout(done, delay)
        signal.addEventListener('abort', done, { once: true })
        if (signal.aborted) done()
      })
    } finally {
      clearTimeout(timer)
      this.waiters.delete(done)
      signal.removeEventListener('abort', done)
    }
  }
  async alarm() {
    if (!this.room) return
    if (this.room.expires > Date.now()) {
      await this.ctx.storage.setAlarm(this.room.expires)
      return
    }
    await this.ctx.storage.deleteAll()
    this.room = undefined
    this.wake()
  }
  async fetch(request) {
    try {
      const { code, route, data } = await request.json()
      let now = Date.now()
      let room = this.room
      let me
      if (route === 'create') {
        check(!room, 'Room code in use.', 409)
        me = member('host', '', blank)
        room = { code, config: config(data.config), members: [me] }
        freshRound(room)
      } else {
        activeRoom(room, now)
        if (route !== 'state') room = structuredClone(room)
        if (route === 'join') me = join(room, data, now)
        else {
          me = session(room, data.token)
          if (
            route === 'state' &&
            data.wait === true &&
            data.version === versionAt(room, now) &&
            this.waiters.size < 384
          ) {
            await this.wait(room, now, request.signal)
            now = Date.now()
            room = activeRoom(this.room, now)
            me = session(room, data.token)
          }
          if (route === 'action') act(room, me, data, now)
        }
      }
      if (route !== 'state') {
        room.revision = (room.revision ?? 0) + 1
        room.expires = now + WEEK
        this.room = room
        // Queue both writes before yielding. Durable Object output gates keep
        // responses inside the object until the storage commit succeeds.
        const writes = [this.ctx.storage.put('room', room)]
        if (route === 'create')
          writes.push(this.ctx.storage.setAlarm(room.expires))
        await Promise.all(writes)
        this.wake()
      }
      return json(view(room, me, now))
    } catch (error) {
      return failure(error)
    }
  }
}
async function body(request) {
  const reader = request.body?.getReader()
  check(reader, 'Missing JSON body.')
  const decoder = new TextDecoder()
  let raw = '',
    size = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.byteLength
    check(size <= MAX_BODY, 'Request too large.', 413)
    raw += decoder.decode(value, { stream: true })
  }
  let data
  try {
    data = JSON.parse(raw + decoder.decode())
  } catch {}
  check(
    data && typeof data === 'object' && !Array.isArray(data),
    'Expected a JSON object.',
  )
  return data
}
export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url)
      if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
      check(request.method === 'POST', 'Use POST.', 405)
      check(
        !request.headers.has('Origin') ||
          request.headers.get('Origin') === url.origin,
        'Invalid origin.',
        403,
      )
      check(
        request.headers.get('Content-Type')?.split(';')[0].trim() ===
          'application/json',
        'Use application/json.',
        415,
      )
      const match = url.pathname.match(/^\/api\/(\d{6})\/(join|action|state)$/)
      check(match || url.pathname === '/api/create', 'Unknown endpoint.', 404)
      // Allow a whole classroom to share one public address when joining.
      const limiter = !match
        ? env.CREATES
        : match[2] === 'join'
          ? env.JOINS
          : null
      if (limiter) {
        const { success } = await limiter.limit({
          key: request.headers.get('CF-Connecting-IP') || 'local',
        })
        check(success, 'Too many attempts. Try again in a minute.', 429)
      }
      const data = await body(request)
      for (let i = 0; i < 12; i++) {
        const code = match ? match[1] : String(100000 + randomIndex(900000))
        const route = match ? match[2] : 'create'
        const room = env.ROOMS.get(env.ROOMS.idFromName(code))
        const response = await room.fetch('https://room.internal/', {
          method: 'POST',
          signal: request.signal,
          body: JSON.stringify({ code, route, data }),
        })
        if (match || response.status !== 409) return response
      }
      return json({ error: 'Could not allocate a room. Try again.' }, 503)
    } catch (error) {
      return failure(error)
    }
  },
}
