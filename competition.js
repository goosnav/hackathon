import { check } from './public/config.js'
import { projectId, projects } from './public/projects.js'

export function randomIndex(size) {
  const limit = 2 ** 32 - (2 ** 32 % size)
  let n
  do {
    n = crypto.getRandomValues(new Uint32Array(1))[0]
  } while (n >= limit)
  return n % size
}
export function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1)
    ;[items[i], items[j]] = [items[j], items[i]]
  }
}
export const firstGame = (room) =>
  (room.round ?? 1) === 1 && (room.stage ?? 1) === 1
export const frozen = (room) =>
  room.config.format === 'bracket' &&
  (!firstGame(room) || room.phase !== 'lobby')
const entrants = (room) =>
  projects(room.members.filter((m) => m.role === 'player'))
const matches = (room) => room.bracket?.[(room.stage ?? 1) - 1] ?? []
const contested = (room) => matches(room).filter((m) => m.a && m.b)
export function activeIds(room) {
  return room.bracket?.length
    ? contested(room).flatMap((m) => [m.a, m.b])
    : null
}
export function canSubmit(room, me) {
  const active = activeIds(room)
  return me.role === 'player' && (!active || active.includes(projectId(me)))
}
export function seed(room) {
  if (room.config.format !== 'bracket' || room.bracket?.length) return
  const ids = entrants(room).map((p) => p.id)
  check(ids.length >= 2, 'A bracket needs at least two entries.', 409)
  shuffle(ids)
  // Spread byes across the first stage so every later match has two entrants.
  const size = 2 ** Math.ceil(Math.log2(ids.length))
  room.bracket = []
  for (let n = size / 2; n >= 1; n /= 2) {
    const stage = []
    for (let i = 0; i < n; i++) {
      const a = n === size / 2 ? ids[i] : null
      const b = n === size / 2 ? (ids[i + n] ?? null) : null
      stage.push({ a, b, winner: a && !b ? a : null, scoreA: 0, scoreB: 0 })
    }
    room.bracket.push(stage)
  }
}
export function voters(room) {
  const judges = room.members.filter((m) => m.role === 'judge' && m.approved)
  if (!judges.length)
    judges.push(...room.members.filter((m) => m.role === 'host'))
  if (room.config.mixed)
    judges.push(...room.members.filter((m) => m.role === 'player' && !m.manual))
  return judges
}
export const hasVote = (m) =>
  !!(m.ballot?.length || Object.keys(m.ratings ?? {}).length)
export function eligibleIds(room, me) {
  if (!voters(room).includes(me)) return []
  const own = projectId(me)
  if (room.bracket?.length)
    return contested(room)
      .filter((m) => m.a !== own && m.b !== own)
      .flatMap((m) => [m.a, m.b])
  return entrants(room)
    .map((p) => p.id)
    .filter((id) => id !== own)
}
export function vote(room, me, data) {
  const eligible = new Set(eligibleIds(room, me))
  if (room.config.metrics?.length) {
    const ratings = data.ratings
    check(
      ratings &&
        typeof ratings === 'object' &&
        !Array.isArray(ratings) &&
        Object.keys(ratings).length,
      'Choose an entry to score.',
    )
    for (const [id, values] of Object.entries(ratings)) {
      check(eligible.has(id), 'Choose an eligible project.')
      check(
        Array.isArray(values) &&
          values.length === room.config.metrics.length &&
          values.every(
            (v, i) =>
              (Number.isInteger(v) && v >= 1 && v <= 5) ||
              (!room.config.metrics[i].weight && (v === null || v === 0)),
          ),
        'Score each weighted criterion from 1 to 5.',
      )
    }
    me.ratings = { ...me.ratings, ...ratings }
    return
  }
  const b = data.ballot
  check(
    Array.isArray(b) &&
      b.length &&
      new Set(b).size === b.length &&
      b.every((id) => eligible.has(id)),
    'Choose distinct eligible projects.',
  )
  if (room.bracket?.length) {
    check(
      contested(room).every(
        (m) => !eligible.has(m.a) || b.includes(m.a) !== b.includes(m.b),
      ),
      'Pick one winner per match.',
    )
  } else check(b.length <= 3, 'Rank up to three projects.')
  me.ballot = b
}
export function coverage(room) {
  const panel = voters(room)
  const judges = panel.filter(hasVote)
  const ids = activeIds(room) ?? entrants(room).map((p) => p.id)
  // Only count ballots that a voter can actually complete, including byes.
  let expected = 0,
    complete = 0
  const competing = new Set(ids)
  for (const voter of panel) {
    const count =
      ids.length -
      (competing.has(projectId(voter)) ? (room.bracket?.length ? 2 : 1) : 0)
    if (!count) continue
    expected++
    if (
      room.config.metrics?.length
        ? Object.keys(voter.ratings ?? {}).length === count
        : voter.ballot?.length
    )
      complete++
  }
  let missingIds = []
  if (room.config.metrics?.length) {
    const rated = new Set(judges.flatMap((m) => Object.keys(m.ratings ?? {})))
    missingIds = ids.filter((id) => !rated.has(id))
  } else if (room.bracket?.length) {
    const votes = new Set(judges.flatMap((m) => m.ballot ?? []))
    missingIds = contested(room)
      .filter((m) => !votes.has(m.a) && !votes.has(m.b))
      .flatMap((m) => [m.a, m.b])
  }
  return {
    missingIds,
    voteCount: judges.length,
    expected,
    complete,
    canPublish: !missingIds.length && (!ids.length || !!judges.length),
  }
}
const compare = (a, b) =>
  b.score - a.score ||
  a.late - b.late ||
  b.first - a.first ||
  b.second - a.second
const roundScore = (n) => Math.round(n * 100) / 100
function tally(room) {
  const metrics = room.config.metrics ?? []
  const active = activeIds(room)
  const totals = new Map()
  for (const p of entrants(room)) {
    if (active && !active.includes(p.id)) continue
    totals.set(p.id, {
      id: p.id,
      name: p.name,
      memberIds: p.members.map((m) => m.id),
      late: Number(p.late),
      score: 0,
      first: 0,
      second: 0,
      count: 0,
      marks: metrics.map(() => ({ sum: 0, count: 0 })),
    })
  }
  const weight = metrics.reduce((sum, m) => sum + m.weight, 0)
  for (const judge of voters(room)) {
    if (metrics.length) {
      for (const [id, values] of Object.entries(judge.ratings ?? {})) {
        const row = totals.get(id)
        if (!row) continue
        row.score += metrics.reduce(
          (sum, m, i) => sum + m.weight * values[i],
          0,
        )
        values.forEach((value, i) => {
          if (!value) return
          row.marks[i].sum += value
          row.marks[i].count++
        })
        row.count++
      }
    } else
      judge.ballot?.forEach((id, i) => {
        const row = totals.get(id)
        if (!row) return
        if (room.bracket?.length) {
          row.score++
          return
        }
        row.score += 3 - i
        if (i === 0) row.first++
        if (i === 1) row.second++
      })
  }
  const rows = [...totals.values()]
  if (weight)
    for (const r of rows)
      r.score = r.count ? roundScore(r.score / (weight * r.count)) : 0
  return rows
}
const ranks = (rows) =>
  rows.map(({ id, score }, i) => ({ id, score, rank: i + 1 }))
export const legacyScores = (room) => ranks(tally(room).sort(compare))
export function hasNext(room) {
  if (room.phase !== 'results') return false
  return room.bracket?.length
    ? room.round < room.config.games || room.stage < room.bracket.length
    : (room.round ?? 1) < (room.config.rounds ?? 1)
}
export function advance(room) {
  check(hasNext(room), 'No further games.', 409)
  if (room.bracket?.length && room.round === room.config.games) {
    room.stage++
    room.round = 1
  } else room.round++
}
function accumulate(row, game) {
  row.score = roundScore(row.score + game.score)
  row.late += game.late
  row.first += game.first
  row.second += game.second
}
function empty(id, name, memberIds) {
  return {
    id,
    name,
    memberIds,
    score: 0,
    late: 0,
    first: 0,
    second: 0,
    stage: 0,
  }
}
function updateBracket(room, game, overall) {
  const next = room.bracket[room.stage]
  const finish = room.round === room.config.games
  for (const [i, m] of matches(room).entries()) {
    if (m.b) {
      m.totals ??= [empty(m.a), empty(m.b)]
      for (const row of m.totals) accumulate(row, game.get(row.id))
      ;[m.scoreA, m.scoreB] = m.totals.map((r) => r.score)
      if (finish) {
        const pair = [...m.totals]
        // A one-game match must use the same tie draw as the game results.
        if (room.config.games === 1)
          pair.sort((a, b) => game.get(a.id).order - game.get(b.id).order)
        else shuffle(pair)
        m.winner = pair.sort(compare)[0].id
      }
    }
    for (const id of [m.a, m.b]) if (id) overall.get(id).stage = room.stage
    if (m.winner) {
      overall.get(m.winner).stage = room.stage + 1
      if (next) next[Math.floor(i / 2)][i % 2 ? 'b' : 'a'] = m.winner
    }
  }
}
export function publish(room) {
  const { missingIds, canPublish } = coverage(room)
  check(
    canPublish,
    missingIds.length
      ? 'Finish scoring the remaining entries.'
      : 'Wait for at least one vote.',
    409,
  )
  const rows = tally(room)
  shuffle(rows)
  rows.sort(compare)
  room.standings = ranks(rows)
  room.feedback = room.config.metrics?.length
    ? rows.map(({ id, marks }) => ({
        id,
        averages: marks.map(({ sum, count }) =>
          count ? roundScore(sum / count) : null,
        ),
      }))
    : []
  room.phase = 'results'
  if (!room.bracket?.length && (room.config.rounds ?? 1) === 1) return
  const overall = new Map()
  const previous = new Map((room.overall ?? []).map((r) => [r.id, r]))
  const game = new Map(rows.map((r, order) => [r.id, { ...r, order }]))
  function add(id, name, memberIds, result) {
    const row = previous.get(id) ?? empty(id, name, memberIds)
    row.name = name
    row.memberIds = memberIds
    if (result) accumulate(row, result)
    overall.set(id, row)
  }
  for (const p of entrants(room)) {
    const result = game.get(p.id)
    if (room.config.shuffleTeams) {
      for (const m of p.members) add(m.id, m.name, [m.id], result)
    } else
      add(
        p.id,
        p.name,
        p.members.map((m) => m.id),
        result,
      )
  }
  if (room.bracket?.length) updateBracket(room, game, overall)
  room.overall = [...overall.values()]
  // Preserve the first game's draw order for exact ties in its summary.
  if (firstGame(room) && !room.config.shuffleTeams) {
    const order = new Map(rows.map((r, i) => [r.id, i]))
    room.overall.sort(
      (a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity),
    )
  } else shuffle(room.overall)
  room.overall.sort((a, b) => b.stage - a.stage || compare(a, b))
}
export function competitionView(room, me, phase) {
  const eligible = eligibleIds(room, me)
  const canJudge =
    voters(room).includes(me) && (me.role !== 'player' || !!eligible.length)
  const info = coverage(room)
  const bracket = (room.bracket ?? []).map((stage) =>
    stage.map(({ a, b, winner, scoreA, scoreB }) => ({
      a,
      b,
      winner,
      scoreA,
      scoreB,
    })),
  )
  return {
    round: room.round ?? 1,
    stage: room.stage ?? 1,
    bracket,
    activeIds: activeIds(room),
    eligibleIds: eligible,
    canJudge,
    canSubmit: canSubmit(room, me),
    canConfigure: me.role === 'host' && phase === 'lobby' && firstGame(room),
    canRemovePlayers: !frozen(room),
    canWriteIn:
      room.config.format !== 'bracket' &&
      (me.role === 'host' || (me.role === 'judge' && me.approved)),
    ...info,
    canPublish: phase === 'judging' && info.canPublish,
    ratings: me.ratings ?? {},
    feedback: phase === 'results' ? (room.feedback ?? []) : [],
    hasNext: hasNext(room),
    standings: (room.overall ?? []).map(
      ({ id, name, score, memberIds }, i) => ({
        id,
        name,
        score,
        memberIds,
        rank: i + 1,
      }),
    ),
  }
}
