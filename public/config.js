export class Problem extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}
export function check(ok, message, status = 400) {
  if (!ok) throw new Problem(message, status)
}
export function field(value, label, max, required = true) {
  check(typeof value === 'string', 'Enter ' + label + '.')
  value = value.trim()
  check(!required || value, 'Enter ' + label + '.')
  check(
    value.length <= max,
    label + ' must be ' + max + ' characters or fewer.',
  )
  return value
}
export function config(input) {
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
    kind = 'code',
    format = 'regular',
    rounds = 1,
    games = 1,
    mixed = false,
    shuffleTeams = false,
    metrics = [],
    teams = 'solo',
    rules = [],
    showRules = true,
    graceSeconds = 0,
    interpret = false,
  } = input
  check(
    ['code', 'script', 'story', 'poetry', 'art', 'custom'].includes(kind),
    'Choose an activity.',
  )
  check(['regular', 'bracket'].includes(format), 'Choose a format.')
  for (const count of [rounds, games])
    check(
      Number.isInteger(count) && count >= 1 && count <= 10,
      'Choose 1 to 10 rounds or games.',
    )
  check(
    typeof mixed === 'boolean' && typeof shuffleTeams === 'boolean',
    'Choose valid team and judging options.',
  )
  check(
    Array.isArray(metrics) && metrics.length <= 8,
    'Use up to eight judging criteria.',
  )
  const names = new Set()
  const criteria = metrics.map((metric) => {
    const name = field(metric?.name, 'Criterion', 40)
    check(!names.has(name.toLowerCase()), 'Use distinct criterion names.')
    names.add(name.toLowerCase())
    const weight = metric.weight
    check(
      Number.isInteger(weight) && weight >= 0 && weight <= 100,
      'Use whole weights from 0 to 100.',
    )
    return { name, weight }
  })
  check(
    !criteria.length || criteria.some((m) => m.weight > 0),
    'Give at least one criterion a positive weight.',
  )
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
    kind,
    format,
    rounds,
    games,
    mixed,
    shuffleTeams: format === 'regular' && teams !== 'solo' && shuffleTeams,
    metrics: criteria,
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
