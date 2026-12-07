import qr from './qr.js'
import { defaultConfig, renderReels, configEditor } from './reels.js'
import { joinPanel, participantPanel, avatarHTML } from './participants.js'
const $ = (id) => document.getElementById(id)
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )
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
<p><b>Host</b> · Set up a room. Share the code. Approve judges.</p>
<p><b>Players</b> · Join on your device. Post progress and a demo.</p>
<p><b>Judges</b> · Rank up to three projects when time expires.</p>
<p>Votes score 3, 2 and 1 points. Ties share a place.</p>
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
async function action(type, fields = {}) {
  if (busy) throw Error('Wait for the previous change to finish.')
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
    state?.phase === 'spinning'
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
        boundary - Date.now() - offset + 20,
      ),
    ),
  )
}
function accept(s) {
  state = s
  offset = s.now - Date.now()
  render(s)
}
function tick() {
  const s = state
  if (!s) return
  const ms =
    {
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
  running: 'Time left',
  paused: 'Paused',
  judging: 'Time’s up · Judging',
  results: 'Round complete',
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
  $('settings').hidden = home || !host || p !== 'lobby'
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
  $('prompt').textContent = prompt
  const votes = s.judges.filter((j) => j.voted).length
  let controls = ''
  if (host)
    controls = home
      ? button('create', 'Set up hackathon…', 'primary go')
      : {
          lobby: button('spin', 'Spin & start', 'primary go'),
          running: button('pause', 'Pause') + button('finish', 'End early'),
          paused:
            button('resume', 'Resume', 'primary') +
            button('finish', 'End early'),
          judging:
            (votes
              ? button('publish', 'Reveal winners', 'primary')
              : 'Waiting for votes') + button('reset', 'New round'),
          results: button('reset', 'New round', 'primary'),
        }[p] || ''
  set('controls', controls)
  $('winners').hidden = p !== 'results'
  if (p === 'results')
    set(
      'winners',
      '<h1>Hackathon winners</h1><div class="podium">' +
        s.results
          .filter((r) => r.rank <= 3 && r.score > 0)
          .map((r) => {
            const player = s.players.find((x) => x.id === r.id)
            return `<div class="place r${r.rank}"><b>${['', '1st', '2nd', '3rd'][r.rank]}</b>${avatarHTML(player)}${esc(player.name)}<br><small>${r.score} pt${r.score === 1 ? '' : 's'}</small></div>`
          })
          .join('') +
        '</div>',
    )
  if (home) return
  $('status').textContent =
    'Room ' +
    s.code +
    '  ·  ' +
    s.players.length +
    ' playing  ·  ' +
    s.judges.filter((j) => j.approved).length +
    ' judging'
  if (!host) {
    $('invite').parentElement.hidden = true
    $('personal').hidden = false
    participantPanel($('personal'), s, action)
  }
  const remove = (x) =>
    host && !tv && p !== 'results' ? button('remove', 'Remove', '', x.id) : ''
  const pages = Math.max(1, Math.ceil(s.players.length / 16))
  page %= pages
  const shown = tv ? s.players.slice(page * 16, page * 16 + 16) : s.players
  const players = shown
    .map(
      (x) =>
        `<div class="person">${avatarHTML(x)}<div><div class="between"><b>${esc(x.name)}</b><span>${x.progress}%</span></div><div class="meter" role="meter" aria-label="${esc(x.name)} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${x.progress}"><i style="width:${x.progress}%"></i></div><span class="update">${esc(x.note)} ${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Open demo ↗</a>` : ''}</span></div>${remove(x)}</div>`,
    )
    .join('')
  const judges = s.judges
    .map(
      (x) =>
        `<div class="person">${avatarHTML(x)}<div><b>${esc(x.name)}</b> · ${x.voted ? 'Voted' : x.approved ? 'Approved' : 'Pending'}</div>${host && !x.approved && p !== 'results' ? button('approve', 'Approve', 'primary', x.id) : ''}${remove(x)}</div>`,
    )
    .join('')
  $('board').hidden = false
  const pending = s.judges.some((j) => !j.approved)
  const judgeList =
    '<h2>Judges (' +
    s.judges.length +
    ') · ' +
    votes +
    ' voted</h2>' +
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
  const progress =
    '<h2>Players (' +
    s.players.length +
    ') ' +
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
      localStorage.setItem('hackathon.config', JSON.stringify(next))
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
    finish: 'Stop the timer and close submissions now?',
    reset:
      'Clear the prompt, progress, demos and votes? Everyone stays in the room.',
    publish: 'Close voting and show the winners to everyone?',
  }
  if (warnings[type] && !confirm(warnings[type])) return
  b.disabled = true
  try {
    if (type === 'create') setup()
    else if (type === 'visibility')
      await action(type, { showRules: state.config.showRules === false })
    else if (type === 'prev' || type === 'next') {
      page += type === 'next' ? 1 : Math.ceil(state.players.length / 16) - 1
      render(state)
    } else if (type === 'copy') {
      await navigator.clipboard.writeText(inviteURL())
      b.textContent = 'Copied!'
      setTimeout(() => (b.textContent = 'Copy join link'), 1800)
    } else await action(type, { id })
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

function cue(id) {
  if (!/^[\w-]{11}$/.test(id)) return
  localStorage.setItem('hackathon.mix', JSON.stringify(id))
  $('mix').value = [...$('mix').options].some((o) => o.value === id)
    ? id
    : 'custom'
  $('custom').hidden = $('mix').value !== 'custom'
  $('watch').href = 'https://www.youtube.com/watch?v=' + id
  $('video').innerHTML =
    '<button aria-label="Play music" style="--cover:url(https://i.ytimg.com/vi/' +
    id +
    '/hqdefault.jpg)"><span>▶ Play</span></button>'
  $('video').firstElementChild.onclick = () => {
    const frame = document.createElement('iframe')
    frame.title = 'Lock-in radio on YouTube'
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
    frame.referrerPolicy = 'strict-origin-when-cross-origin'
    frame.src =
      'https://www.youtube-nocookie.com/embed/' +
      id +
      '?autoplay=1&playsinline=1&loop=1&playlist=' +
      id
    $('video').replaceChildren(frame)
  }
}
$('mix').onchange = () => {
  $('custom').hidden = $('mix').value !== 'custom'
  if ($('custom').hidden) cue($('mix').value)
  else $('custom').firstElementChild.focus()
}
$('custom').onsubmit = (e) => {
  e.preventDefault()
  let id = $('custom').firstElementChild.value.trim()
  try {
    const u = new URL(id)
    id = u.searchParams.get('v') || u.pathname.split('/').filter(Boolean).pop()
  } catch {}
  if (!/^[\w-]{11}$/.test(id)) {
    message('error', 'Paste a YouTube video link.')
    return
  }
  message('error', '')
  cue(id)
}
cue(read('hackathon.mix', '8b3fqIBrNW0'))
