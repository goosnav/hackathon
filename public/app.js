import { radio } from './music.js'
import qr from './qr.js'
import { defaultConfig, renderReels, configEditor } from './reels.js'
import { joinPanel, participantPanel, avatarHTML } from './participants.js'
import { formatPrompt } from './presets.js'
import { submissionButton, presentSubmission } from './submissions.js'
import {
  feedbackHTML,
  roundLabel,
  bracketHTML,
  standingsHTML,
  podiumHTML,
} from './competition-view.js'
const $ = (id) => document.getElementById(id)
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )
let music = () => {}
try {
  music = radio($('music'))
} catch {
  $('music').hidden = true
}
const params = new URLSearchParams(location.search)
let code = params.get('room') || params.get('join') || ''
const key = (c) => 'hackathon.room.' + c
const read = (k, f = null) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? f
  } catch {
    return f
  }
}
let config = read('hackathon.config', defaultConfig),
  state,
  offset = 0,
  busy = false,
  revision = 0
let local = read(key(code))
const set = (id, html) => {
  if ($(id)._html !== html) {
    $(id).innerHTML = html
    $(id)._html = html
  }
}
function message(id, text) {
  $(id).textContent = text
  $(id).hidden = !text
}
function report(e) {
  message($('dialog').open ? 'dialogError' : 'error', e.message)
}
function modal(title, html = '') {
  $('dialogTitle').textContent = title
  $('body').innerHTML = html
  message('dialogError', '')
  $('dialog').showModal()
}
$('close').onclick = () => $('dialog').close()
let tv = false,
  page = 0
function television(on) {
  tv = on
  page = 0
  document.body.classList.toggle('tv', tv)
  $('full').textContent = tv ? 'Exit TV view' : 'TV view'
  render(state)
  window.scrollTo(0, 0)
}
$('full').onclick = () => {
  television(!tv)
  if (tv && document.fullscreenEnabled)
    document.documentElement.requestFullscreen().catch(() => {})
  else if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
}
document.onfullscreenchange = () => {
  if (!document.fullscreenElement && tv) television(false)
}
setInterval(() => {
  if (tv && state.players.length > 16) {
    page++
    render(state)
  }
}, 12000)
$('help').onclick = () =>
  modal(
    'Quick help',
    `
<p><b>Host</b> · Choose an activity and share the room code. Advanced settings include scoring and settings files.</p>
<p><b>Players</b> · Share progress and submit your work. Changes during judging count as late.</p>
<p><b>Judges</b> · Rank entries, pick match winners or score the listed criteria. The host judges when there are no judges.</p>
<p>Prompt ties keep the draw. Late entries lose scoring ties.</p>
<p>Keep this browser for access. Rooms expire after seven inactive days.</p>`,
  )
async function api(path, data, signal) {
  const r = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: signal || AbortSignal.timeout(15000),
  })
  const result = await r
    .json()
    .catch(() => ({ error: 'The room service did not respond. Try again.' }))
  if (!r.ok || result.error)
    throw Object.assign(new Error(result.error), { status: r.status })
  return result
}
function enter(s) {
  localStorage.setItem(
    key(s.code),
    JSON.stringify({ token: s.token, role: s.role, time: Date.now() }),
  )
  if (s.role !== 'host') {
    location.replace('/?room=' + s.code)
    return
  }
  // Keep the radio playing when the host opens a room.
  code = s.code
  local = read(key(code))
  history.replaceState(null, '', '/?room=' + code)
  $('recent').hidden = true
  invite()
  accept(s)
  poll()
}
let waiting
// Preserve click order even when two approvals or a spin arrive before
// the first response. Bind each change to the draw visible at click time.
let changes = Promise.resolve()
function action(type, fields = {}) {
  const data = { ...(state.drawId ? { drawId: state.drawId } : {}), ...fields }
  const result = changes.then(() => sendAction(type, data))
  changes = result.catch(() => {})
  return result
}
async function sendAction(type, fields) {
  busy = true
  revision++
  waiting?.abort()
  message('error', '')
  try {
    accept(await api(code + '/action', { token: local.token, type, ...fields }))
  } finally {
    busy = false
  }
}
async function poll() {
  if (busy) {
    setTimeout(poll, 500)
    return
  }
  const v = revision
  try {
    waiting = new AbortController()
    const signal = AbortSignal.any([waiting.signal, AbortSignal.timeout(30000)])
    const s = await api(
      code + '/state',
      { token: local.token, version: state?.version, wait: !!state?.version },
      signal,
    )
    if (v === revision) {
      accept(s)
      message('network', '')
    }
  } catch (e) {
    if (v !== revision) {
      setTimeout(poll, 200)
      return
    }
    if (v === revision && [401, 404].includes(e.status)) {
      localStorage.removeItem(key(code))
      location.replace('/?join=' + code + '&expired=1')
      return
    }
    message('network', 'Reconnecting… ' + e.message)
  }
  const boundary =
    state?.phase === 'review'
      ? state.reviewEnd
      : state?.phase === 'spinning'
        ? state.start
        : state?.phase === 'running'
          ? state.end
          : Infinity
  setTimeout(
    poll,
    Math.max(
      120,
      Math.min(
        document.hidden ? 5000 : state?.role === 'host' ? 500 : 1800,
        boundary > Date.now() + offset
          ? boundary - Date.now() - offset + 20
          : 1500,
      ),
    ),
  )
}
function accept(s) {
  if (local && local.role !== s.role) {
    local.role = s.role
    localStorage.setItem(key(s.code), JSON.stringify(local))
  }
  state = s
  offset = s.now - Date.now()
  render(s)
  try {
    music(s)
  } catch {
    message('network', 'Radio unavailable. The round continues.')
  }
  runInterpreter(s)
}

// Only the host loads weights. A failed or stale suggestion cannot change the
// clock, voting, original constraints or a later draw.
let job = null
function runInterpreter(s) {
  const enabled =
    s.role === 'host' &&
    s.config.interpret &&
    (!s.config.kind || s.config.kind === 'code')
  const key =
    !enabled || s.interpretation || s.originalOnly
      ? null
      : s.phase === 'lobby'
        ? 'warm'
        : ['spinning', 'review', 'running'].includes(s.phase)
          ? s.drawId
          : null
  if (!key) {
    job?.controller.abort()
    job = null
    message('modelStatus', '')
    return
  }
  if (job?.key === key) return
  const previous = job
  const controller = new AbortController()
  job = { key, controller }
  if (previous?.key !== 'warm') previous?.controller.abort()
  const current = () =>
    job?.controller === controller && !controller.signal.aborted
  const onStatus = (text) => {
    if (current()) message('modelStatus', String(text).slice(0, 120))
  }
  ;(async () => {
    const model = await import('./interpreter.js')
    if (!current()) return
    const options = { signal: controller.signal, onStatus }
    if (key === 'warm') {
      await model.warmup(options)
      onStatus('Local model ready')
      return
    }
    const text = await model.interpret(
      s.picks,
      s.config.wheels.map((w) => w.label),
      options,
    )
    if (!current()) return
    if (typeof text !== 'string' || !text.trim() || text.length > 320)
      throw Error('Invalid suggestion')
    // The normal room listener receives the result. Never replace a newer
    // snapshot with a background request that may have finished out of order.
    await api(s.code + '/action', {
      token: local.token,
      type: 'interpret',
      drawId: key,
      text,
    })
    onStatus('')
  })().catch(() => onStatus('Using the original prompt.'))
}
function tick() {
  const s = state
  if (!s) return
  const ms =
    {
      review: s.reviewEnd - Date.now() - offset,
      paused: s.remaining,
      running: s.end - Date.now() - offset,
      judging: 0,
      results: 0,
    }[s.phase] ?? s.config.minutes * 60000
  const n = Math.max(0, Math.ceil(ms / 1000))
  $('timer').textContent = [
    Math.floor(n / 3600),
    Math.floor(n / 60) % 60,
    n % 60,
  ]
    .map((x) => String(x).padStart(2, '0'))
    .join(':')
}
setInterval(tick, 200)
const button = (type, label, cls = '', id = '') =>
  `<button data-do="${type}" data-id="${id}" class="${cls}">${label}</button>`
const phases = {
  lobby: 'Round length',
  spinning: 'Drawing the challenge…',
  review: 'Vote closes in',
  running: 'Time left',
  paused: 'Paused',
  judging: 'Time’s up · Judging',
  results: 'Round complete',
}
// Update the existing buttons in place so another vote cannot interrupt a tap.
function renderVote(s) {
  const open = s.phase === 'review'
  $('review').hidden = !open
  const last = s.lastReview
  const showLast = last && ['spinning', 'running', 'paused'].includes(s.phase)
  $('lastVote').hidden = !showLast
  if (showLast) {
    const result = last.outcome === 'reroll' ? 'Rerolled' : 'Kept'
    $('lastVote').textContent =
      result +
      (last.override ? ' by host' : '') +
      ' · ' +
      last.keep +
      ' keep, ' +
      last.reroll +
      ' reroll · ' +
      last.voted +
      ' of ' +
      last.eligible +
      ' voted'
  }
  if (!open) return
  const { keep, reroll, mine } = s.review
  const voted = s.review.voted ?? keep + reroll
  const eligible =
    s.review.eligible ??
    1 + s.players.length + s.judges.filter((j) => j.approved).length
  const turnout = voted + ' of ' + eligible + ' voted'
  if ($('turnout').textContent !== turnout) $('turnout').textContent = turnout
  const allowed = s.approved || s.role === 'host'
  for (const row of $('review').querySelectorAll('[data-choice]')) {
    const key = row.dataset.choice,
      count = s.review[key],
      selected = mine === key
    row.disabled = !allowed
    row.setAttribute('aria-pressed', String(selected))
    row.querySelector('b').textContent = count
    row.querySelector('i').style.width =
      (voted ? (100 * count) / voted : 0) + '%'
  }
}
function render(s) {
  const home = !s.code,
    host = s.role === 'host',
    p = s.phase
  $('stage').hidden = false
  if (!home)
    $('invite').parentElement.querySelector('h2').lastChild.textContent =
      'Join this room'
  document.body.dataset.phase = p
  $('full').hidden = home || !host
  $('settings').hidden =
    home || !host || p !== 'lobby' || s.canConfigure === false
  const metrics = s.config.metrics || []
  $('criteria').hidden = home || !metrics.length || p === 'results'
  set(
    'criteriaList',
    metrics
      .map(
        (m) =>
          '<li>' +
          esc(m.name) +
          ' · ' +
          (m.weight ? '×' + m.weight : 'Feedback only') +
          '</li>',
      )
      .join(''),
  )
  const rules = s.config.rules || []
  const visible = !host || s.config.showRules !== false
  $('rules').hidden = home || !rules.length || p === 'results'
  set(
    'rules',
    (visible
      ? '<b>Rules</b><ul>' +
        rules.map((r) => '<li>' + esc(r) + '</li>').join('') +
        '</ul>'
      : '') +
      (host
        ? button(
            'visibility',
            visible ? 'Hide on TV' : 'Show rules on TV',
            'ruleToggle',
          )
        : ''),
  )

  $('identity').textContent = home ? '' : '· ' + s.role + ' · ' + s.code
  $('phase').textContent = phases[p]
  tick()
  $('reels').hidden = p === 'results'
  renderReels($('reels'), s)
  let prompt = ''
  if (s.picks.length === 3 && p !== 'spinning') {
    const [a, b, c] = s.picks
    prompt =
      s.config.wheels.map((w) => w.label).join('/') ===
      'Product/Customer/Revenue'
        ? 'Build ' +
          a +
          ' for ' +
          b +
          '. ' +
          c[0].toUpperCase() +
          c.slice(1) +
          '.'
        : 'Make money with ' +
          s.picks.map((x) => '“' + x + '”').join(' + ') +
          '.'
  }
  if (prompt) prompt = formatPrompt(s.config, s.picks) || prompt
  const suggested = p !== 'spinning' && s.interpretation
  $('prompt').textContent = suggested || prompt
  if (suggested) {
    const original = document.createElement('small')
    original.textContent = s.picks.join(' · ')
    $('prompt').append(original)
    if (host)
      original.insertAdjacentHTML(
        'beforeend',
        ' ' + button('original', 'Use original'),
      )
  }
  const votes = s.voteCount ?? s.judges.filter((j) => j.voted).length
  renderVote(s)
  const restart =
    s.config.format === 'bracket' || s.config.rounds > 1
      ? 'Start over'
      : 'New round'
  let controls = ''
  if (host)
    controls = home
      ? button('create', 'Set up hackathon…', 'primary go')
      : {
          lobby: button('spin', 'Spin', 'primary go'),
          review:
            button('proceed', 'Start now') + button('reroll', 'Reroll now'),
          running: button('pause', 'Pause') + button('finish', 'End early'),
          paused:
            button('resume', 'Resume', 'primary') +
            button('finish', 'End early'),
          judging:
            ((s.canPublish ??
            (votes || (!s.players.length && !s.judges.some((j) => j.approved))))
              ? button(
                  'publish',
                  !s.players.length
                    ? 'Finish solo'
                    : s.config.format === 'bracket'
                      ? 'Reveal results'
                      : 'Reveal winners',
                  'primary',
                )
              : s.missingIds?.length
                ? 'Awaiting scores · ' + s.missingIds.length + ' entries'
                : 'Waiting for votes') + button('reset', restart),
          results: s.hasNext
            ? button(
                'advance',
                s.config.format === 'bracket' ? 'Next game' : 'Next round',
                'primary',
              )
            : button('reset', restart, 'primary'),
        }[p] || ''
  if (
    p === 'judging' &&
    s.expected &&
    (s.config.mixed ||
      s.config.metrics?.length ||
      s.config.format === 'bracket')
  )
    controls =
      '<span>' +
      s.complete +
      ' of ' +
      s.expected +
      ' ballots complete</span> ' +
      controls
  set('controls', controls)
  const label = roundLabel(s)
  $('roundLabel').hidden = !label
  $('roundLabel').textContent = label
  const podium = p === 'results' ? podiumHTML(s, esc, avatarHTML) : ''
  $('winners').hidden = !podium
  set('winners', podium)
  const bracket = bracketHTML(s, esc)
  const standings = standingsHTML(s, esc)
  $('bracketPanel').hidden = !bracket
  $('standingsPanel').hidden = !standings
  const stageKey = [s.stage, s.round, p === 'results'].join('/')
  if (bracket && $('bracket').dataset.stage !== stageKey) {
    $('bracketPanel').open = true
    $('bracket').dataset.stage = stageKey
    requestAnimationFrame(() => {
      const current = $('bracket').querySelector('.current')
      if (current) $('bracket').scrollLeft = current.offsetLeft
    })
  }
  if (!bracket) delete $('bracket').dataset.stage
  set('bracket', bracket ? '<div class="tree">' + bracket + '</div>' : '')
  set('standings', standings)
  const feedback = feedbackHTML(s, esc)
  $('feedbackPanel').hidden = !feedback
  set('feedback', feedback)
  if (home) return
  $('status').textContent =
    'Room ' +
    s.code +
    '  ·  ' +
    s.players.length +
    ' playing  ·  ' +
    s.judges.filter((j) => j.approved).length +
    (s.config.mixed ? ' dedicated judges · Players also judge' : ' judging')
  if (!host) $('invite').parentElement.hidden = true
  $('personal').hidden = host && p !== 'judging'
  if (!$('personal').hidden) participantPanel($('personal'), s, action)
  const remove = (x) =>
    host &&
    !tv &&
    p !== 'results' &&
    (s.canRemovePlayers !== false || s.judges.includes(x))
      ? button('remove', 'Remove', '', x.id)
      : ''
  const roster = [...s.players].sort(
    (a, b) => (a.team ?? Infinity) - (b.team ?? Infinity),
  )
  const pages = Math.max(1, Math.ceil(roster.length / 16))
  page %= pages
  const shown = tv ? roster.slice(page * 16, page * 16 + 16) : roster
  const players = shown
    .map((x) =>
      x.manual
        ? `<div class="person"><b>${esc(x.name)}</b>${remove(x)}</div>`
        : `<div class="person">${avatarHTML(x)}<div><div class="between"><b>${x.team ? 'Team ' + x.team + ' · ' : ''}${esc(x.name)}${x.late ? ' · Late' : ''}</b><span>${x.progress}%</span></div><div class="meter" role="meter" aria-label="${esc(x.name)} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${x.progress}"><i style="width:${x.progress}%"></i></div><span class="update">${submissionButton(x)} ${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Open ${s.config.kind && s.config.kind !== 'code' ? 'link' : 'demo'} ↗</a>` : ''} ${esc(x.note)}</span></div>${remove(x)}</div>`,
    )
    .join('')
  const judges = s.judges
    .map(
      (x) =>
        `<div class="person">${avatarHTML(x)}<div><b>${esc(x.name)}</b> · ${x.voted ? (s.config.metrics?.length ? 'Scoring' : 'Voted') : x.approved ? 'Approved' : 'Pending'}</div>${host && !x.approved && p !== 'results' ? button('approve', 'Approve', 'primary', x.id) : ''}${remove(x)}</div>`,
    )
    .join('')
  $('board').hidden = false
  const pending = s.judges.some((j) => !j.approved)
  const judgeList = !s.judges.length
    ? ''
    : '<h2>Judges (' +
      s.judges.length +
      ')' +
      (!s.config.mixed &&
      !s.config.metrics?.length &&
      ['judging', 'results'].includes(p)
        ? ' · ' + votes + (votes === 1 ? ' final ballot' : ' final ballots')
        : '') +
      '</h2>' +
      (judges ? '<div class="roster">' + judges + '</div>' : '')
  const pager =
    tv && pages > 1
      ? button('prev', '‹') +
        ' ' +
        (page + 1) +
        ' / ' +
        pages +
        ' ' +
        button('next', '›')
      : ''
  const teamNotice =
    p === 'lobby' && s.config.teams === 'before'
      ? ' · Teams at spin'
      : ['lobby', 'spinning', 'review'].includes(p) &&
          s.config.teams === 'after'
        ? ' · Teams after prompt locks'
        : ''
  const progress =
    '<h2>Players (' +
    s.players.length +
    ') ' +
    teamNotice +
    pager +
    '</h2>' +
    (players ? '<div class="roster progress">' + players + '</div>' : '')
  set('board', pending ? judgeList + progress : progress + judgeList)
}
function preview() {
  state = {
    role: 'host',
    phase: 'lobby',
    config,
    picks: [],
    players: [],
    judges: [],
    now: Date.now(),
  }
  render(state)
}
function setup() {
  const creating = !state.code
  modal('Hackathon Setup Wizard')
  configEditor(
    $('body'),
    state.config,
    async (next) => {
      if (creating) enter(await api('create', { config: next }))
      else await action('configure', { config: next })
      config = next
      try {
        localStorage.setItem('hackathon.config', JSON.stringify(next))
      } catch {}
      $('dialog').close()
    },
    () => $('dialog').close(),
    creating ? 'Create room' : 'Save settings',
  )
}
$('settings').onclick = setup
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-do]')
  if (!b) return
  const { do: type, id } = b.dataset
  const warnings = {
    remove: 'Remove this person and their votes or entry?',
    finish: 'Stop the timer and start judging?',
    advance:
      'Continue? Standings stay. This clears the current submissions and scorecards.',
    reset: 'Start over and clear all rounds, submissions and votes?',
    publish: 'Close voting and show the winners to everyone?',
  }
  if (type === 'play')
    warnings.play = 'Join as a player and judge other entries?'
  if (type === 'publish' && state.complete < state.expected)
    warnings.publish =
      state.complete +
      ' of ' +
      state.expected +
      ' ballots complete. Close voting and count all saved votes?'
  if (type === 'publish' && !state.players.length)
    warnings.publish = 'Finish without rankings?'
  if (warnings[type] && !confirm(warnings[type])) return
  b.disabled = true
  try {
    if (type === 'present') {
      const player = state.players.find((p) => p.id === id)
      if (!player) throw Error('Entry unavailable.')
      modal(player.name)
      await presentSubmission($('body'), state, player)
    } else if (type === 'advance') await action('next')
    else if (type === 'create') setup()
    else if (type === 'decide')
      await action(type, { drawId: state.drawId, choice: b.dataset.choice })
    else if (type === 'proceed' || type === 'reroll')
      await action(type, { drawId: state.drawId })
    else if (type === 'visibility')
      await action(type, { showRules: state.config.showRules === false })
    else if (type === 'prev' || type === 'next') {
      page += type === 'next' ? 1 : Math.ceil(state.players.length / 16) - 1
      render(state)
    } else if (type === 'copy') {
      await navigator.clipboard.writeText(inviteURL())
      b.textContent = 'Copied!'
      setTimeout(() => (b.textContent = 'Copy join link'), 1800)
    } else
      await action(type, {
        id,
        ...(state.drawId ? { drawId: state.drawId } : {}),
      })
  } catch (err) {
    report(err)
  } finally {
    b.disabled = false
  }
})
const inviteURL = () => location.origin + '/?join=' + code
function invite() {
  const q = qr(0, 'M')
  q.addData(inviteURL())
  q.make()
  $('invite').innerHTML =
    '<div class="center"><div class="code">' +
    code +
    '</div>' +
    q.createSvgTag({ cellSize: 4, margin: 16, scalable: true }) +
    '<div class="join-address">' +
    esc(location.host).replaceAll('.', '.<wbr>') +
    '</div><div>' +
    button('copy', 'Copy join link') +
    '</div></div>'
}
function recent() {
  const rooms = Object.keys(localStorage)
    .filter((k) => /^hackathon\.room\.\d{6}$/.test(k))
    .map((k) => ({ ...read(k), code: k.slice(-6) }))
    .sort((a, b) => b.time - a.time)
  if (!rooms.length) return
  $('recent').hidden = false
  $('recent').lastElementChild.innerHTML = rooms
    .map(
      (r) => `<a href="/?room=${r.code}">Resume ${r.code} · ${esc(r.role)}</a>`,
    )
    .join('')
}
if (code && local) {
  invite()
  $('status').textContent = 'Connecting to room…'
  poll()
} else if (params.has('join') || params.has('room')) {
  $('invite').parentElement.hidden = true
  $('music').hidden = true
  document.querySelector('aside').hidden = true
  document.querySelector('.layout').style.gridTemplateColumns = '1fr'
  $('personal').hidden = false
  if (params.has('expired'))
    message(
      'error',
      'That room or session has ended. Check the code and join again.',
    )
  joinPanel(
    $('personal'),
    /^\d{6}$/.test(code) ? code : '',
    async (c, data) => {
      if (read(key(c))) {
        location.assign('/?room=' + c)
        return
      }
      enter(await api(c + '/join', data))
    },
  )
} else {
  $('invite').innerHTML =
    '<label for="digits">Room code</label><form id="entry"><input id="digits" placeholder="000000" required inputmode="numeric" pattern="[0-9]{6}" maxlength="6" name="join"><button class="primary">Join</button></form>'
  recent()
  preview()
}
