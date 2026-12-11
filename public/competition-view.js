import { projects } from './projects.js'

function stageName(remaining) {
  return (
    ['Final', 'Semifinals', 'Quarterfinals'][remaining] ||
    'Round of ' + 2 ** (remaining + 1)
  )
}

export function roundLabel(s) {
  if (s.config.format !== 'bracket')
    return s.config.rounds > 1
      ? `Round ${s.round || 1} of ${s.config.rounds}`
      : ''
  const stage = s.bracket?.length
    ? stageName(s.bracket.length - s.stage)
    : 'Tournament'
  return (
    stage +
    (s.config.games > 1 ? ` · Game ${s.round || 1} of ${s.config.games}` : '')
  )
}

export function bracketHTML(s, escape) {
  if (!s.bracket?.length) return ''
  const names = new Map(projects(s.players).map((p) => [p.id, p.name]))
  const side = (id, score, winner, empty) => {
    if (!id) return `<div class="vacant">${empty}</div>`
    const label = escape(names.get(id) || 'Withdrawn')
    return `<div class="${id === winner ? 'advanced' : ''}"><span>${id === winner ? '✓ ' : ''}${label}</span><b>${score ?? ''}</b></div>`
  }
  return s.bracket
    .map(
      (
        matches,
        i,
      ) => `<section class="stage-column ${i + 1 === s.stage ? 'current' : ''}">
    <h2>${stageName(s.bracket.length - i - 1)}</h2>
    ${matches.map((m) => `<div class="pair-slot"><div class="pair">${side(m.a, m.scoreA, m.winner, i ? 'TBD' : 'Bye')}${side(m.b, m.scoreB, m.winner, i ? 'TBD' : 'Bye')}</div></div>`).join('')}
    </section>`,
    )
    .join('')
}

export function standingsHTML(s, escape) {
  if (
    !s.standings?.length ||
    (s.config.format !== 'bracket' && s.config.rounds <= 1)
  )
    return ''
  return `<table class="totals"><thead><tr><th>Place</th><th>Entry</th><th>Points</th></tr></thead><tbody>${s.standings.map((row) => `<tr><td>${row.rank}</td><td>${escape(row.name)}</td><td>${row.score}</td></tr>`).join('')}</tbody></table>`
}

export function podiumHTML(s, escape, avatarHTML) {
  const series = s.config.format === 'bracket' || s.config.rounds > 1
  if (s.hasNext && s.config.format === 'bracket') return ''
  const entries = projects(s.players)
  const overall = series && !s.hasNext && s.standings?.length
  const rows = overall ? s.standings : s.results
  if (!rows.length) return '<h1>Round complete</h1>'
  const title = s.hasNext
    ? 'Round winners'
    : s.config.format === 'bracket'
      ? 'Tournament winners'
      : !s.config.kind || s.config.kind === 'code'
        ? 'Hackathon winners'
        : 'Winners'
  return (
    '<h1>' +
    title +
    '</h1><div class="podium">' +
    rows
      .filter((r) => r.rank <= 3)
      .map((r) => {
        const entry = entries.find((x) => x.id === r.id)
        const members = overall
          ? s.players.filter((p) => r.memberIds?.includes(p.id))
          : entry?.members || []
        const pictures = members
          .filter((m) => !m.manual)
          .map(avatarHTML)
          .join('')
        return `<div class="place r${r.rank}"><b>${['', '1st', '2nd', '3rd'][r.rank]}</b>${pictures}${escape(overall ? r.name : entry?.name)}<br><small>${r.score} pt${r.score === 1 ? '' : 's'}</small></div>`
      })
      .join('') +
    '</div>'
  )
}

export function feedbackHTML(s, escape) {
  if (!s.feedback?.length) return ''
  const names = new Map(projects(s.players).map((p) => [p.id, p.name]))
  return `<table class="totals"><thead><tr><th>Entry</th>${s.config.metrics.map((m) => `<th>${escape(m.name)} ×${m.weight}</th>`).join('')}</tr></thead><tbody>${s.feedback.map((row) => `<tr><td>${escape(names.get(row.id))}</td>${row.averages.map((v) => `<td>${v ?? '—'}</td>`).join('')}</tr>`).join('')}</tbody></table>`
}
