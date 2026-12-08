import { projectId, projects } from './public/projects.js'
import { validatePitch } from './public/pitch.js'
import { randomWord } from './dictionary.js'

// Each room owns its clock and membership. Only this Worker can call the
// object's internal create endpoint. The public route always assigns the code.
const WEEK = 7 * 86400000
const MAX_BODY = 160000
const blank = '0'.repeat(256)
class Problem extends Error {
  constructor(message, status = 400) {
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
    'Set up three constraints.',
  )
  const {
    teams = 'solo',
    rules = [],
    showRules = true,
    graceSeconds = 0,
    interpret = false,
  } = input
  check(['solo', 'before', 'after'].includes(teams), 'Choose a team setting.')
  check(
    Number.isInteger(graceSeconds) && graceSeconds >= 0 && graceSeconds <= 120,
    'Choose a review time from 0 to 120 whole seconds.',
  )
  check(
    typeof interpret === 'boolean',
    'Choose whether to interpret the prompt.',
  )
  check(Array.isArray(rules) && rules.length <= 16, 'Enter up to 16 rules.')
  check(typeof showRules === 'boolean', 'Choose whether to show the rules.')
  return {
    minutes: input.minutes,
    teams,
    graceSeconds,
    interpret,
    rules: rules.map((rule) => field(rule, 'Rule', 120)),
    showRules,
    wheels: input.wheels.map((w) => {
      const label = field(w?.label, 'Constraint name', 32)
      if (w.source === 'dictionary')
        return { label, source: 'dictionary', items: [] }
      check(
        Array.isArray(w.items) && w.items.length >= 1 && w.items.length <= 100,
        'Give each constraint 1 to 100 entries.',
      )
      return {
        label,
        items: w.items.map((item) => field(item, 'Constraint entry', 100)),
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
    teamsFormed: false,
    standings: null,
    drawId: null,
    reviewEnd: null,
    reviewPending: false,
    lastReview: null,
    interpretation: '',
    originalOnly: false,
    start: null,
    end: null,
    remaining: null,
    picks: [],
  })
  room.members = room.members.filter((m) => !m.manual)
  for (const member of room.members) {
    delete member.team
    member.choice = null
    if (member.role === 'player')
      Object.assign(member, { progress: 0, note: '', url: '', late: false })
    if (member.role !== 'player') member.ballot = []
  }
}
function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1)
    ;[items[i], items[j]] = [items[j], items[i]]
  }
}
function formTeams(room) {
  if (room.teamsFormed) return
  const players = room.members.filter((m) => m.role === 'player' && !m.manual)
  shuffle(players)
  const count = Math.max(1, Math.floor(players.length / 2))
  players.forEach((player, i) => {
    player.team = 1 + (i % count)
  })
  room.teamsFormed = true
}
function placeLatePlayer(room, player) {
  const sizes = new Map()
  for (const m of room.members) {
    if (m.team) sizes.set(m.team, (sizes.get(m.team) || 0) + 1)
  }
  const smallest = Math.min(...sizes.values())
  const available = [...sizes.keys()].filter(
    (team) => sizes.get(team) === smallest,
  )
  player.team =
    smallest < 3
      ? available[randomIndex(available.length)]
      : Math.max(0, ...sizes.keys()) + 1
}
function projectIds(room) {
  return new Set(room.members.filter((m) => m.role === 'player').map(projectId))
}
function draw(room, at) {
  const picks = room.config.wheels.map((w) =>
    w.source === 'dictionary' ? null : w.items[randomIndex(w.items.length)],
  )
  const used = new Set(
    [...picks.filter(Boolean), ...room.picks].map((s) => s.toLowerCase()),
  )
  for (const [i, pick] of picks.entries()) {
    if (pick !== null) continue
    picks[i] = randomWord(randomIndex, used)
    used.add(picks[i].toLowerCase())
  }
  room.picks = picks
  room.drawId = crypto.randomUUID()
  room.interpretation = ''
  room.originalOnly = false
  for (const m of room.members) m.choice = null
  room.start = at + 5000
  room.reviewEnd = room.start + (room.config.graceSeconds ?? 0) * 1000
  room.reviewPending = room.reviewEnd > room.start
  room.end = room.reviewEnd + Math.round(room.config.minutes * 60000)
  room.phase = 'timed'
}
function canReview(m) {
  return (
    !m.manual &&
    (m.role === 'host' ||
      m.role === 'player' ||
      (m.role === 'judge' && m.approved))
  )
}
function reviewTotals(room) {
  const counts = { keep: 0, reroll: 0, eligible: 0 }
  for (const m of room.members) {
    if (!canReview(m)) continue
    counts.eligible++
    if (m.choice === 'keep' || m.choice === 'reroll') counts[m.choice]++
  }
  return { ...counts, voted: counts.keep + counts.reroll }
}
function review(room, me) {
  const { keep, reroll, voted, eligible } =
    !room.reviewPending && room.lastReview?.outcome === 'keep'
      ? room.lastReview
      : reviewTotals(room)
  return {
    keep,
    reroll,
    voted,
    eligible,
    mine: canReview(me) ? (me.choice ?? null) : null,
  }
}
function closeReview(room, override) {
  const totals = reviewTotals(room)
  const outcome = override ?? (totals.reroll > totals.keep ? 'reroll' : 'keep')
  room.lastReview = { ...totals, outcome, override: override !== undefined }
  room.reviewPending = false
  return outcome
}
function voters(room) {
  const judges = room.members.filter((m) => m.role === 'judge' && m.approved)
  return judges.length ? judges : room.members.filter((m) => m.role === 'host')
}
function drawId(room) {
  return room.drawId ?? (room.start == null ? null : 'legacy-' + room.start)
}
function pendingLock(room) {
  return (
    room.reviewPending ||
    (room.phase === 'timed' &&
      room.config.teams === 'after' &&
      !room.teamsFormed)
  )
}
function nextAlarm(room) {
  return pendingLock(room)
    ? Math.min(room.reviewEnd, room.expires)
    : room.expires
}
// Compute time boundaries on every request, including writes. A suspended host
// tab or a sleeping Durable Object cannot extend the submission deadline.
function phaseAt(room, now) {
  if (room.phase !== 'timed') return room.phase
  if (now < room.start) return 'spinning'
  if (now < room.reviewEnd) return 'review'
  return now < room.end ? 'running' : 'judging'
}
function member(role, name, picture) {
  return {
    role,
    name,
    avatar: picture,
    id: crypto.randomUUID(),
    token: crypto.randomUUID(),
    approved: role !== 'judge',
    ...(role === 'judge'
      ? { ballot: [] }
      : { progress: 0, note: '', url: '', late: false }),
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
  const me = addMember(room, role, data)
  if (role === 'player' && room.teamsFormed) placeLatePlayer(room, me)
  return me
}
function addMember(room, role, data) {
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
  const currentDraw = () =>
    check(
      drawId(room) && data.drawId === drawId(room),
      'The draw has changed. Refresh and try again.',
      409,
    )
  if (data.drawId !== undefined) currentDraw()
  switch (data.type) {
    case 'decide':
      during('review')
      currentDraw()
      check(canReview(me), 'Permission denied.', 403)
      check(['keep', 'reroll'].includes(data.choice), 'Choose keep or reroll.')
      me.choice = data.choice
      return
    case 'writeIn': {
      during('judging')
      check(
        me.role === 'host' || (me.role === 'judge' && me.approved),
        'Permission denied.',
        403,
      )
      const entry = addMember(room, 'player', { name: data.name })
      entry.manual = true
      entry.token = null
      return
    }
    case 'avatar':
      me.avatar = avatar(data.avatar)
      return
    case 'update':
      requireRole('player')
      during('running', 'judging')
      if (phase === 'judging') {
        check(
          typeof data.url === 'string' && data.url.trim(),
          'Only demo links are open.',
          409,
        )
        const url = link(field(data.url, 'Project link', 2048))
        if (url !== me.url) {
          me.url = url
          me.late = true
        }
        return
      }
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
      check(voters(room).includes(me), 'Permission denied.', 403)
      during('judging')
      const projects = projectIds(room)
      const b = data.ballot
      check(
        Array.isArray(b) &&
          b.length >= 1 &&
          b.length <= 3 &&
          new Set(b).size === b.length &&
          b.every((id) => projects.has(id)),
        'Rank one to three different projects.',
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
      if (room.config.teams === 'before') formTeams(room)
      draw(room, now)
      break
    case 'interpret':
      during('spinning', 'review', 'running')
      currentDraw()
      check(room.config.interpret, 'Interpretation is disabled.', 409)
      check(!room.originalOnly, 'Using the original prompt.', 409)
      const text = field(data.text, 'Interpretation', 320)
      try {
        room.interpretation = validatePitch(text)
      } catch {
        throw new Problem('Invalid pitch.')
      }
      break
    case 'original':
      currentDraw()
      room.originalOnly = true
      room.interpretation = ''
      break
    case 'proceed':
      during('review')
      currentDraw()
      closeReview(room, 'keep')
      if (room.config.teams === 'after') formTeams(room)
      room.reviewEnd = now
      room.end = now + Math.round(room.config.minutes * 60000)
      break
    case 'reroll':
      during('review')
      currentDraw()
      closeReview(room, 'reroll')
      draw(room, now)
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
      during('lobby', 'spinning', 'review', 'running', 'paused', 'judging')
      const target = room.members.find(
        (m) => m.id === data.id && m.role !== 'host',
      )
      check(target, 'Member no longer in this room.', 409)
      if (data.type === 'approve') {
        check(target.role === 'judge', 'Select a judge.')
        target.approved = true
        me.ballot = []
      } else {
        room.members = room.members.filter((m) => m !== target)
        const remaining = projectIds(room)
        for (const judge of room.members.filter((m) => m.ballot)) {
          judge.ballot = judge.ballot.filter((id) => remaining.has(id))
        }
      }
      break
    }
    case 'publish':
      during('judging')
      check(
        !room.members.some((m) => m.role === 'player') ||
          voters(room).some((m) => m.ballot?.length),
        'Wait for at least one vote.',
        409,
      )
      room.standings = scores(room, true)
      room.phase = 'results'
      break
    case 'reset':
      freshRound(room)
      break
    default:
      throw new Problem('Unknown action.', 400)
  }
}
function scores(room, drawTies = false) {
  const totals = new Map()
  const players = room.members.filter((m) => m.role === 'player')
  for (const { id, late } of projects(players))
    totals.set(id, { id, late, score: 0, first: 0, second: 0 })
  for (const judge of voters(room)) {
    judge.ballot?.forEach((id, i) => {
      const row = totals.get(id)
      row.score += 3 - i
      if (i === 0) row.first++
      if (i === 1) row.second++
    })
  }
  const rows = [...totals.values()]
  // Stable sort keeps the draw order only for exact ties. Older published
  // rooms lack saved standings and must give the same result on every read.
  if (drawTies) shuffle(rows)
  rows.sort(
    (a, b) =>
      b.score - a.score ||
      Number(a.late) - Number(b.late) ||
      b.first - a.first ||
      b.second - a.second,
  )
  return rows.map(({ id, score }, i) => ({ id, score, rank: i + 1 }))
}
function versionAt(room, now) {
  return (room.revision ?? 0) + '/' + phaseAt(room, now)
}
function activeRoom(room, now) {
  check(
    room && room.expires > now,
    'Room not found. Check the six digits.',
    404,
  )
  return room
}
function session(room, token) {
  const member = room.members.find(
    (m) => !m.manual && m.token && m.token === token,
  )
  check(member, 'Session ended. Join the room again.', 401)
  return member
}
function view(room, me, now) {
  const { code, config, picks, start, end, remaining } = room
  const { id, token, role, approved } = me
  const phase = phaseAt(room, now)
  const players = room.members
    .filter((m) => m.role === 'player')
    .map(
      ({
        id,
        name,
        avatar,
        progress,
        note,
        url,
        team,
        late = false,
        manual = false,
      }) => ({
        late,
        team,
        manual,
        id,
        name,
        avatar,
        progress,
        note,
        url,
      }),
    )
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
    config: {
      teams: 'solo',
      rules: [],
      showRules: true,
      graceSeconds: 0,
      interpret: false,
      ...config,
    },
    drawId: drawId(room),
    reviewEnd: room.reviewEnd ?? room.start,
    review: review(room, me),
    lastReview: room.lastReview ?? null,
    interpretation: room.interpretation ?? '',
    originalOnly: !!room.originalOnly,
    canJudge: voters(room).includes(me),
    voteCount: voters(room).filter((m) => m.ballot?.length).length,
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
    results: phase === 'results' ? (room.standings ?? scores(room)) : [],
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
      phase === 'spinning'
        ? room.start
        : phase === 'review'
          ? room.reviewEnd
          : phase === 'running'
            ? room.end
            : Infinity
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
  async commit(room) {
    // Publish the new revision and enqueue storage before yielding. This keeps
    // concurrent requests on the same draw even if they wake simultaneously.
    room.revision = (room.revision ?? 0) + 1
    this.room = room
    await Promise.all([
      this.ctx.storage.put('room', room),
      this.ctx.storage.setAlarm(nextAlarm(room)),
    ])
    this.wake()
  }
  settle(now) {
    if (
      !this.room ||
      !pendingLock(this.room) ||
      now < this.room.reviewEnd ||
      now >= this.room.expires
    )
      return
    const room = structuredClone(this.room)
    // Anchor the next draw to the actual deadline even after a delayed alarm.
    // An entirely missed second review has no votes and proceeds automatically.
    if (room.reviewPending && closeReview(room) === 'reroll') {
      draw(room, room.reviewEnd)
      if (now >= room.reviewEnd) closeReview(room)
    }
    if (room.config.teams === 'after' && now >= room.reviewEnd) formTeams(room)
    return this.commit(room)
  }
  async alarm() {
    if (!this.room) return
    const now = Date.now()
    if (now >= this.room.expires) {
      await this.ctx.storage.deleteAll()
      this.room = undefined
      this.wake()
      return
    }
    return this.settle(now) ?? this.ctx.storage.setAlarm(nextAlarm(this.room))
  }
  async fetch(request) {
    try {
      const { code, route, data } = await request.json()
      let now = Date.now()
      let transition
      while ((transition = this.settle(now))) {
        await transition
        now = Date.now()
      }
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
            while ((transition = this.settle(now))) {
              await transition
              now = Date.now()
            }
            room = activeRoom(this.room, now)
            me = session(room, data.token)
          }
          if (route === 'action') act(room, me, data, now)
        }
      }
      if (route !== 'state') {
        room.expires = now + WEEK
        await this.commit(room)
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
