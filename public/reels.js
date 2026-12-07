// The first three lists read as “Build [product] for [customer]. [Revenue].”
const lists = {
  Product: [
    'a tiny marketplace',
    'a browser game',
    'a one-button app',
    'a printable kit',
    'a brutally honest calculator',
    'a premium newsletter',
    'a booking service',
    'a personal assistant',
    'a recommendation engine',
    'a digital vending machine',
    'a pocket-sized course',
    'a leaderboard',
    'a gift generator',
    'a browser extension',
    'a members-only club',
    'a surprisingly useful spreadsheet',
    'a daily challenge',
    'a custom report',
    'a very opinionated directory',
    'a reminder service',
  ],
  Customer: [
    'first-time landlords',
    'cat owners with disposable income',
    'wedding DJs',
    'people who hate meetings',
    'food truck owners',
    'competitive grandparents',
    'indie cartoonists',
    'forgetful freelancers',
    'long-distance couples',
    'people with too many hobbies',
    'dog walkers',
    'tiny museums',
    'garage bands',
    'night owls',
    'thrift store flippers',
    'overworked teachers',
    'farmers market vendors',
    'nervous first dates',
    'board game collectors',
    'people who keep buying plants',
  ],
  Revenue: [
    'charge $5 a month',
    'take a cut of each sale',
    'sell a $29 lifetime pass',
    'sell a premium upgrade',
    'find a local sponsor',
    'charge per use',
    'sell a gift edition',
    'offer a paid rush option',
    'sell a team license',
    'charge for personalization',
    'take preorders',
    'sell a starter bundle',
    'offer a pay-what-you-want price',
    'sell a $99 concierge version',
    'make the first use free and charge for the second',
  ],
  'Random word': [
    'pickle',
    'velvet',
    'receipt',
    'thunder',
    'goose',
    'fax',
    'mushroom',
    'spoon',
    'moon',
    'laundry',
    'pirate',
    'bubble',
    'tunnel',
    'accordion',
    'lighthouse',
    'sardine',
    'pigeon',
    'rubber',
    'haunted',
    'waffle',
    'pocket',
    'glitter',
    'socks',
    'elevator',
    'cactus',
    'magnet',
    'midnight',
    'gravy',
    'volcano',
    'trophy',
  ],
  Constraint: [
    'works offline',
    'fits on a postcard',
    'uses only one button',
    'has a mascot',
    'works without an account',
    'prints a souvenir',
    'costs less than a sandwich',
    'can be gifted',
    'takes ten seconds to explain',
    'makes a satisfying noise',
  ],
  Problem: [
    'missed appointments',
    'awkward introductions',
    'too much paperwork',
    'wasted food',
    'forgotten birthdays',
    'empty seats',
    'last-minute gifts',
    'unpaid invoices',
    'lonely lunch breaks',
    'lost tools',
    'decision fatigue',
    'unused subscriptions',
  ],
}

export const defaultConfig = {
  minutes: 60,
  rules: ['Show a working demo', 'Name your price'],
  showRules: true,
  wheels: ['Product', 'Customer', 'Revenue'].map((label) => ({
    label,
    items: [...lists[label]],
  })),
}

// Original sprites. Each row is one scanline. Keep the silhouette sharp at projector size.
const palette = {
  k: '#18203a',
  w: '#fff',
  l: '#e8ebf4',
  s: '#acb3cc',
  d: '#666985',
  b: '#2474eb',
  B: '#163ea4',
  c: '#71e8ff',
  C: '#0ab2ef',
  g: '#6fe52a',
  y: '#ffca24',
  Y: '#fff582',
  o: '#f88a16',
  O: '#b94c13',
  p: '#ff9895',
  r: '#df3031',
  R: '#8c1934',
  t: '#ffe4b0',
  e: '#70420d',
  G: '#198238',
}
const art = [
  [
    '...kkkkkkkkkkkkkkkkkk',
    '..kwwwwwwwwwwwwwwwwwsk',
    '..kwlllllllllllllllssdk',
    '..kwlkkkkkkkkkkkkklssdk',
    '..kwkBBBBBBBBBBBBBksddk',
    '..kwkBccccCCCCCCCbksddk',
    '..kwkBcccCCCCCCCCbksddk',
    '..kwkBccCkkCCCkkCbksddk',
    '..kwkBcCCkkCCCkkCbksddk',
    '..kwkBCCCCCCCCCCCbksddk',
    '..kwkBCCkCCCCCCCkbksddk',
    '..kwkBCCCkkkkkkkCbksddk',
    '..kwkBbbbbbbbbbbbbksddk',
    '..kwlkkkkkkkkkkkkklssdk',
    '..kwlllllllllllgkllssdk',
    '..kssssssssssssssssddk',
    '...kkkkkkkkkkkkkkkkkk',
    '.......kllllllsdk',
    '....kkkkkkkkkkkkkkkkk',
    '...kwwwwwwwwwwwwwwssk',
    '..kwdkdkdkdkdkdkdsdk',
    '.kwdkdkdkdkdkdkdssdk',
    'kwsslllllllllssssdkk',
    'kkkkkkkkkkkkkkkkkk',
  ],
  [
    '...kk.............kk',
    '...kyk...........kyk',
    '...kyyk.........kyok',
    '...kypyk.kkkkk.kyook',
    '...kyppkyyoyoykypook',
    '...kyyyyyyoyoyyyyook',
    '..kyyyyyyyyyyyyyyyook',
    '..kyyyyyyyyyyyyyyyook',
    '..kyykkkyyyyyykkkyook',
    '..kyykwkyyyyyykwkyook',
    'k.ktykkkyytttykkkyotk.k',
    '.kktppptttkkktttppptkk',
    '..kttttttttkttttttttk',
    'kkkttttttkkkkkttttttkkk',
    '...ktttttttttttttttk',
    '..k.kktttttttttttkk.k',
    '....kBkkkkkkkkkkkBbk',
    '...kbBBkwkrrrkwkBBbbk',
    '..kbbBbbkwkRkwkbbBbbBk',
    '..kbkBbbBkrRrkBbbBbkBk',
    '..kbkbBbbkrRrkbbBbbkBk',
    '..kBkbBbbkrrRkbbBbbkBk',
    '..kkkkkkkkkkkkkkkkkkkk',
  ],
  [
    '........kkk...kkk',
    '.....kkkyyykkkyyok',
    '.....kYyyyyyyyyook',
    '......kYyoyoyyook',
    '.......koyoyoyok',
    '.......kkkkkkkkk',
    '......kgggggggGGk',
    '......kkkkkkkkkkk',
    '.....kYYyyyyyyyook',
    '....kYYyyyyeyyyyook',
    '...kYYyyyyeeeyyyyook',
    '..kYYyyyyeeeeeyyyyook',
    '..kYyyyyeyeyyyyyyyook',
    '.kYYyyyyeyeyyyyyyyyook',
    '.kYyyyyyyeeeeyyyyyyook',
    '.kYyyyyyyyeyeeyyyyyook',
    '.kYyyyyyyyyeyeyyyyooOk',
    '.kyyyyyyeeeeeyyyyyooOk',
    '.koyyyyyyeeeeyyyyoooOk',
    '..koyyyyyyyeyyyooooOk',
    '.koyyyyyyyyyyooooooOOk',
    '.kyooooooooooooOOOOOOk',
    '..kkkkkkkkkkkkkkkkkkk',
  ],
]
const sprites = art.map((rows) => {
  const paths = {}
  rows.forEach((row, y) =>
    [...row].forEach((color, x) => {
      if (color === '.') return
      paths[color] = (paths[color] || '') + 'M' + x + ' ' + y + 'h1v1h-1z'
    }),
  )
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" shape-rendering="crispEdges">' +
    Object.entries(paths)
      .map(
        ([color, d]) => '<path fill="' + palette[color] + '" d="' + d + '"/>',
      )
      .join('') +
    '</svg>'
  return 'data:image/svg+xml,' + encodeURIComponent(svg)
})

function element(tag, cls, text) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text != null) node.textContent = text
  return node
}

function face(index, text) {
  const card = element('div', 'hr-face')
  const icon = element('img')
  icon.src = sprites[index]
  icon.alt = ''
  card.append(icon, element('strong', text ? '' : 'hr-mystery', text || '???'))
  return card
}

const rendered = new WeakMap()
export function renderReels(container, state) {
  const { config, picks, phase, start, now } = state
  const spinning = phase === 'spinning'
  const key = JSON.stringify([config.wheels, picks, spinning, start])
  const old = rendered.get(container)
  if (old?.key === key && old.board.parentNode === container) return
  const board = element('div', 'hr-board')
  rendered.set(container, { key, board })
  container.replaceChildren(board)
  config.wheels.forEach(({ label, items }, i) => {
    const column = element('div', 'hr-column')
    const heading = element('div', 'hr-label', label)
    const viewport = element('div', 'hr-viewport')
    const result = picks?.[i]
    const finalFace = face(i, result)
    viewport.append(finalFace)
    column.append(heading, viewport)
    board.append(column)
    const duration = [2600, 3800, 5000][i]
    const elapsed = Math.max(0, now - (start - 5000))
    if (!spinning || elapsed >= duration) return
    // Keep the winning face in flow so even long custom text fits when the reel stops.
    finalFace.style.visibility = 'hidden'
    const strip = element('div', 'hr-strip')
    strip.setAttribute('aria-hidden', 'true')
    strip.append(face(i))
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const steps = reduced ? 0 : 15 + i * 7
    const offset = Math.floor(Math.random() * items.length)
    for (let j = 0; j < steps; j++)
      strip.append(face(i, items[(offset + j) % items.length]))
    strip.append(face(i, result))
    viewport.append(strip)
    column.classList.add('hr-rolling')
    const frames = reduced
      ? [{ opacity: 1 }, { opacity: 1 }]
      : [
          { transform: 'translateY(0)', easing: 'cubic-bezier(.23,.06,.35,1)' },
          {
            transform: 'translateY(-' + ((steps + 1) * 100 + 4) + '%)',
            offset: 0.97,
          },
          { transform: 'translateY(-' + (steps + 1) * 100 + '%)' },
        ]
    const animation = strip.animate(frames, { duration, fill: 'forwards' })
    animation.onfinish = () => {
      strip.remove()
      finalFace.style.visibility = ''
      column.classList.remove('hr-rolling')
    }
    animation.currentTime = elapsed
  })
}

function field(parent, title, control) {
  const label = element('label', '', title)
  label.append(control)
  parent.append(label)
  return control
}

const lines = (value) =>
  value
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)

function choice(parent, title, options, selected) {
  const select = field(parent, title, element('select'))
  for (const option of options) select.add(new Option(option, option))
  if (selected) select.value = selected
  return select
}

function check(parent, title, checked) {
  const input = field(parent, title, element('input'))
  input.type = 'checkbox'
  input.checked = checked
  input.parentElement.className = 'hr-check'
  input.parentElement.prepend(input)
  return input
}

function rulesEditor(page, config) {
  const rules = config.rules ?? defaultConfig.rules
  const assistants = [
    'Only free AI coding assistants',
    'No AI coding assistants',
  ]
  const languages = [
    'Python only',
    'Assembly only',
    'JavaScript only',
    'C only',
    'Rust only',
  ]
  const optional = [
    ...defaultConfig.rules,
    'Use object-oriented programming',
    'Start from scratch',
  ]
  const known = new Set([...assistants, ...languages, ...optional])
  const pair = element('div', 'hr-pair')
  page.append(pair)
  const ai = choice(
    pair,
    'AI assistants',
    ['Any', ...assistants],
    assistants.find((r) => rules.includes(r)),
  )
  const language = choice(
    pair,
    'Language',
    ['Any', ...languages],
    languages.find((r) => rules.includes(r)),
  )
  const toggles = element('div', 'hr-toggles')
  page.append(toggles)
  const checks = optional.map((rule) =>
    check(toggles, rule, rules.includes(rule)),
  )
  const other = field(page, 'Other rules (one per line)', element('textarea'))
  other.rows = 2
  other.value = rules.filter((r) => !known.has(r)).join('\n')
  const show = check(page, 'Show rules on TV', config.showRules ?? true)
  page.addEventListener('input', () => other.setCustomValidity(''))
  return () => {
    const selected = [ai.value, language.value].filter((r) => r !== 'Any')
    const custom = lines(other.value)
    const rules = [
      ...new Set([
        ...selected,
        ...optional.filter((_, i) => checks[i].checked),
        ...custom,
      ]),
    ]
    const conflicts = [assistants, languages].some(
      (group) => group.filter((r) => rules.includes(r)).length > 1,
    )
    other.setCustomValidity(
      conflicts
        ? 'Choose one assistant policy and one language.'
        : rules.length > 16
          ? 'Choose up to 16 rules.'
          : rules.some((rule) => rule.length > 120)
            ? 'Keep each rule to 120 characters or fewer.'
            : '',
    )
    return { rules, showRules: show.checked }
  }
}

function reelEditor(page, wheel, i) {
  const group = element('div', 'hr-edit-reel')
  page.append(group)
  const drafts = new Map([
    ['Custom', { label: wheel.label, entries: wheel.items.join('\n') }],
  ])
  for (const key of Object.keys(lists))
    drafts.set(key, { label: key, entries: lists[key].join('\n') })
  const preset = choice(
    group,
    'Reel ' + (i + 1),
    drafts.keys(),
    lists[wheel.label]?.join?.('\n') === wheel.items.join('\n')
      ? wheel.label
      : 'Custom',
  )
  const details = element('details')
  const summary = element('summary', '', 'Edit entries')
  details.append(summary)
  group.append(details)
  const label = field(details, 'Reel name', element('input'))
  const entries = field(details, 'One entry per line', element('textarea'))
  Object.assign(label, { maxLength: 32, required: true, value: wheel.label })
  Object.assign(entries, {
    rows: 5,
    required: true,
    value: wheel.items.join('\n'),
  })
  function clearError() {
    label.setCustomValidity('')
    entries.setCustomValidity('')
  }
  preset.onchange = () => {
    const draft = drafts.get(preset.value)
    label.value = draft.label
    entries.value = draft.entries
    entries.scrollTop = 0
    details.open = preset.value === 'Custom'
    clearError()
  }
  label.oninput = entries.oninput = () => {
    preset.value = 'Custom'
    drafts.set('Custom', { label: label.value, entries: entries.value })
    clearError()
  }
  return () => {
    const items = lines(entries.value)
    label.setCustomValidity(label.value.trim() ? '' : 'Name this reel.')
    entries.setCustomValidity(
      !items.length || items.length > 100
        ? 'Enter 1 to 100 lines.'
        : items.some((s) => s.length > 100)
          ? 'Keep each entry to 100 characters or fewer.'
          : '',
    )
    if (!label.validity.valid || !entries.validity.valid) details.open = true
    return { label: label.value.trim(), items }
  }
}

export function configEditor(
  container,
  config,
  save,
  cancel,
  finishLabel = 'Save settings',
) {
  const form = element('form', 'hr-editor')
  // Validate only the visible step. Open any invalid reel before focusing its field.
  form.noValidate = true
  const rail = element('div', 'hr-rail')
  const guide = element('img')
  guide.src = matchMedia('(prefers-reduced-motion: reduce)').matches
    ? '/guide-still.webp'
    : '/guide.webp'
  guide.alt = ''
  const steps = element('ol')
  rail.append(guide, steps)
  const content = element('div', 'hr-content')
  const pages = ['Time', 'Rules', 'Reels'].map((name, i) => {
    steps.append(element('li', '', name))
    const page = element('div', 'hr-page')
    const heading = element(
      'h2',
      '',
      ['How long is the round?', 'Choose the rules', 'Choose three reels'][i],
    )
    heading.tabIndex = -1
    page.append(heading)
    content.append(page)
    return page
  })
  const duration = field(pages[0], 'Round length (minutes)', element('input'))
  Object.assign(duration, {
    type: 'number',
    min: '0.05',
    max: '1440',
    step: 'any',
    required: true,
    value: config.minutes,
  })
  const quick = element('div', 'hr-quick')
  for (const [minutes, name] of [
    [15, '15 min'],
    [30, '30 min'],
    [60, '1 hr'],
    [120, '2 hr'],
  ]) {
    const button = element('button', '', name)
    button.type = 'button'
    button.onclick = () => {
      duration.value = minutes
    }
    quick.append(button)
  }
  pages[0].append(
    quick,
    element('small', '', 'The timer starts after the last reel stops.'),
  )
  const readRules = rulesEditor(pages[1], config)
  const readers = config.wheels.map((wheel, i) =>
    reelEditor(pages[2], wheel, i),
  )
  const error = element('p', 'hr-error')
  error.setAttribute('role', 'alert')
  content.append(error)
  const actions = element('div', 'hr-actions')
  const next = element('button', 'primary')
  next.type = 'submit'
  const back = element('button', '', '< Back')
  const quit = element('button', '', 'Cancel')
  back.type = quit.type = 'button'
  actions.append(back, next, quit)
  form.append(rail, content, actions)
  let step = 0
  function go(index, focus = true) {
    step = index
    error.textContent = ''
    pages.forEach((page, i) => {
      page.hidden = i !== step
      if (i === step) steps.children[i].setAttribute('aria-current', 'step')
      else steps.children[i].removeAttribute('aria-current')
    })
    back.disabled = step === 0
    next.textContent = step === 2 ? finishLabel : 'Next >'
    if (focus) {
      pages[step].firstElementChild.focus({ preventScroll: true })
      const dialog = form.closest('dialog')
      if (dialog) dialog.scrollTop = 0
    }
  }
  back.onclick = () => go(step - 1)
  quit.onclick = () => cancel()
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (next.disabled) return
    const rules = step >= 1 ? readRules() : null
    const wheels = step === 2 ? readers.map((read) => read()) : null
    const invalid = pages[step].querySelector(':invalid')
    if (invalid) return invalid.reportValidity()
    if (step < 2) return go(step + 1)
    error.textContent = ''
    next.disabled = back.disabled = quit.disabled = true
    try {
      await save({ minutes: duration.valueAsNumber, ...rules, wheels })
    } catch (err) {
      error.textContent = err.message || 'Could not save settings.'
    } finally {
      next.disabled = back.disabled = quit.disabled = false
    }
  }
  go(0, false)
  container.replaceChildren(form)
}
