import { normalizeLink, submissionEditor } from './submissions.js'
import { scorecard, matchBallot } from './judging.js'
import { extraPortraits } from './portraits.js'
import { projects, projectId } from './projects.js'

// A portrait is one palette index per pixel, in row-major order.
const colors = [
  '#ffffff',
  '#161621',
  '#797981',
  '#944f29',
  '#ed2038',
  '#ff920e',
  '#ffe538',
  '#22ac39',
  '#13c9cd',
  '#2159e7',
  '#692bad',
  '#ff74bc',
  '#ffd3a5',
  '#a5ee61',
  '#94dbff',
  '#f4f1da',
]
const names =
  'White Ink Gray Brown Red Orange Yellow Green Turquoise Blue Purple Pink Peach Lime Sky Cream'.split(
    ' ',
  )
// The fire goose and clover use 16px versions of the storefront icons.
const fireGoose = [
  '.5..............',
  '..5.4...........',
  '...546c3........',
  '....46053.......',
  '...450cc33......',
  '.....3c00055....',
  '....600010555...',
  '....450000......',
  '.....0000.......',
  '.....0000.......',
  '......0000......',
  '......00000.....',
  '......000000....',
  '.....0000000....',
  '....000000000...',
  '...00000000000..',
].join('')
const goose = [
  '................',
  '......11111.....',
  '.....1000001....',
  '....100000001...',
  '....100000001...',
  '....100001001...',
  '....10000101111.',
  '....100000155551',
  '....10000001111.',
  '....10000001....',
  '....1000001.....',
  '...10000001.....',
  '..100000001.....',
  '.1000000001.....',
  '10000000001.....',
  '00000000001.....',
].join('')
const clover = [
  '................',
  '......1111......',
  '.....1d771......',
  '.....1d777......',
  '.....17771......',
  '...1117771771...',
  '..1d771d77771...',
  '..17777777771...',
  '..11777717771...',
  '...1111711711...',
  '.......771......',
  '.......171......',
  '......171.......',
  '......171.......',
  '......111.......',
  '................',
].join('')
const backgrounds = [...'ed7b96']
const firePortraits = backgrounds.map((color) =>
  fireGoose.replaceAll('.', color),
)
const designs = [
  ['Fire goose', fireGoose],
  ['Goose', goose],
  ['Clover', clover],
  ...extraPortraits,
]
const presets = [
  ...firePortraits,
  ...designs
    .slice(1)
    .flatMap(([, sprite]) =>
      backgrounds.map((color) => sprite.replaceAll('.', color)),
    ),
]
const pick = (values) => values[Math.floor(Math.random() * values.length)]
const clean = (a) =>
  /^[0-9a-f]{256}$/i.test(a) ? a.toLowerCase() : firePortraits[0]
const escape = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )
function draw(ctx, pixels, size) {
  for (let i = 0; i < 256; i++) {
    ctx.fillStyle = colors[parseInt(pixels[i], 16)]
    ctx.fillRect((i % 16) * size, Math.floor(i / 16) * size, size, size)
  }
}
const portraits = new Map()
export function avatarHTML(player) {
  const pixels = clean(player?.avatar)
  if (!portraits.has(pixels)) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 16
    draw(canvas.getContext('2d'), pixels, 1)
    if (portraits.size >= 200) portraits.delete(portraits.keys().next().value)
    portraits.set(pixels, canvas.toDataURL())
  }
  return (
    '<img class="pixel-avatar" width="40" height="40" alt="" src="' +
    portraits.get(pixels) +
    '">'
  )
}

function painter(root, initial, onChange) {
  root.innerHTML = `<div class="px-tools">
    <button type="button" data-tool="pencil">Pencil</button>
    <button type="button" data-tool="fill">Fill</button>
    <button type="button" data-tool="erase">Eraser</button>
    <button type="button" data-undo>Undo</button>
    <button type="button" data-clear>Clear</button>
    <button type="button" data-random>Random</button>
    </div><button type="button" data-gallery aria-expanded="false">Pictures…</button><div class="px-gallery" hidden>${designs.map(([name, sprite], i) => `<button type="button" data-picture-index="${i}" title="${escape(name)}" aria-label="${escape(name)}">${avatarHTML({ avatar: sprite.replaceAll('.', backgrounds[i % backgrounds.length]) })}</button>`).join('')}</div><div class="px-well"><canvas width="320" height="320" tabindex="0" role="application"
    aria-label="16 by 16 pixel portrait. Use arrows to move, Space to paint, Delete to erase."></canvas></div>
    <div class="px-palette">${colors.map((c, i) => `<button type="button" title="${names[i]}" aria-label="${names[i]}" data-color="${i.toString(16)}"></button>`).join('')}</div>
    <small class="px-status"></small>`
  const canvas = root.querySelector('canvas'),
    ctx = canvas.getContext('2d'),
    history = []
  for (const b of root.querySelectorAll('[data-color]'))
    b.style.setProperty('--ink', colors[parseInt(b.dataset.color, 16)])
  let pixels = [...clean(initial)],
    ink = '1',
    tool = 'pencil',
    pointer = null,
    last,
    cursor = 0,
    keyboard = false
  const read = () => pixels.join('')
  function render() {
    draw(ctx, pixels, 20)
    ctx.fillStyle = '#61769333'
    for (let i = 20; i < 320; i += 20) {
      ctx.fillRect(i, 0, 1, 320)
      ctx.fillRect(0, i, 320, 1)
    }
    if (keyboard && document.activeElement === canvas) {
      for (const [offset, color] of [
        [0, 'white'],
        [2, 'black'],
      ]) {
        ctx.strokeStyle = color
        ctx.lineWidth = 2
        ctx.strokeRect(
          (cursor % 16) * 20 + offset + 1,
          Math.floor(cursor / 16) * 20 + offset + 1,
          18 - offset * 2,
          18 - offset * 2,
        )
      }
    }
    root.querySelector('[data-undo]').disabled = !history.length
    for (const b of root.querySelectorAll('[data-tool],[data-color]'))
      b.setAttribute(
        'aria-pressed',
        String(b.dataset.tool === tool || b.dataset.color === ink),
      )
    root.querySelector('.px-status').textContent =
      '16 × 16 pixels  ·  ' +
      (tool === 'erase' ? 'White eraser' : names[parseInt(ink, 16)]) +
      (keyboard
        ? '  ·  ' + ((cursor % 16) + 1) + ', ' + (Math.floor(cursor / 16) + 1)
        : '')
  }
  function save() {
    history.push(read())
    if (history.length > 64) history.shift()
  }
  function changed() {
    render()
    onChange(read())
  }
  root.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    if (b.hasAttribute('data-gallery')) {
      const gallery = root.querySelector('.px-gallery')
      gallery.hidden = !gallery.hidden
      b.setAttribute('aria-expanded', String(!gallery.hidden))
      return
    }
    if (b.dataset.pictureIndex !== undefined) {
      save()
      const i = Number(b.dataset.pictureIndex)
      pixels = [
        ...designs[i][1].replaceAll('.', backgrounds[i % backgrounds.length]),
      ]
      root.querySelector('[data-gallery]').click()
      changed()
      return
    }
    if (b.dataset.tool) tool = b.dataset.tool
    if (b.dataset.color) {
      ink = b.dataset.color
      if (tool === 'erase') tool = 'pencil'
    }
    if (b.hasAttribute('data-clear')) {
      save()
      pixels.fill('0')
    }
    if (b.hasAttribute('data-random')) {
      const current = read()
      save()
      pixels = [...pick(presets.filter((preset) => preset !== current))]
    }
    if (b.hasAttribute('data-undo') && history.length)
      pixels = [...history.pop()]
    if (b.matches('[data-clear],[data-random],[data-undo]')) changed()
    else render()
  }
  function paint(i) {
    if (tool !== 'fill') {
      pixels[i] = tool === 'erase' ? '0' : ink
      return
    }
    const old = pixels[i],
      todo = [i]
    if (old === ink) return
    while (todo.length) {
      const n = todo.pop()
      if (pixels[n] !== old) continue
      pixels[n] = ink
      if (n % 16) todo.push(n - 1)
      if (n % 16 !== 15) todo.push(n + 1)
      if (n >= 16) todo.push(n - 16)
      if (n < 240) todo.push(n + 16)
    }
  }
  const bound = (n) => Math.max(0, Math.min(15, Math.floor(n)))
  function point(e) {
    const r = canvas.getBoundingClientRect()
    return [
      bound(((e.clientX - r.left) * 16) / r.width),
      bound(((e.clientY - r.top) * 16) / r.height),
    ]
  }
  canvas.onpointerdown = (e) => {
    if (pointer !== null || e.button !== 0) return
    keyboard = false
    canvas.setPointerCapture(e.pointerId)
    pointer = e.pointerId
    last = point(e)
    save()
    paint(last[0] + last[1] * 16)
    changed()
  }
  canvas.onpointermove = (e) => {
    if (pointer !== e.pointerId || tool === 'fill') return
    const [x, y] = point(e),
      dx = x - last[0],
      dy = y - last[1],
      n = Math.max(Math.abs(dx), Math.abs(dy))
    if (!n) return
    for (let i = 1; i <= n; i++)
      paint(
        Math.round(last[0] + (dx * i) / n) +
          16 * Math.round(last[1] + (dy * i) / n),
      )
    last = [x, y]
    changed()
  }
  canvas.onlostpointercapture = (e) => {
    if (pointer === e.pointerId) pointer = null
  }
  canvas.onfocus = () => {
    keyboard = pointer === null
    render()
  }
  canvas.onblur = render
  canvas.onkeydown = (e) => {
    const steps = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }
    keyboard = true
    if (steps[e.key]) {
      const [x, y] = steps[e.key]
      cursor =
        bound((cursor % 16) + x) + 16 * bound(Math.floor(cursor / 16) + y)
      render()
    } else if ([' ', 'Enter', 'Delete', 'Backspace'].includes(e.key)) {
      save()
      if (e.key === 'Delete' || e.key === 'Backspace') pixels[cursor] = '0'
      else paint(cursor)
      changed()
    } else return
    e.preventDefault()
  }
  render()
  return read
}

function portraitEditor(root, initial) {
  root.innerHTML = `<details class="px-editor"><summary><span>${avatarHTML({ avatar: initial })}</span> <img class="px-paint-icon" src="/gsnv-paint-icon.svg" width="20" height="20" alt="">Draw your picture</summary><div class="px-paint"></div></details>`
  const preview = root.querySelector('summary span')
  return painter(root.querySelector('.px-paint'), initial, (avatar) => {
    preview.innerHTML = avatarHTML({ avatar })
    const status = root.querySelector('[role=status]')
    if (status) status.textContent = 'Unsaved picture'
  })
}

async function send(button, status, fn, message = '') {
  if (button.disabled) return
  button.disabled = true
  status.textContent = 'Saving…'
  try {
    await fn()
    status.textContent = message
  } catch (e) {
    status.textContent = e.message || 'Could not connect. Try again.'
  } finally {
    button.disabled = false
  }
}

export function joinPanel(container, code, join) {
  panels.delete(container)
  const initial = pick(firePortraits)
  container.innerHTML = `<form class="px-form px-join">
    <label>Room code<input name="code" autocomplete="off" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="6 digits" value="${escape(code)}" required></label>
    <label>Your name<input name="nickname" maxlength="32" autocomplete="nickname" required pattern=".*\\S.*"></label>
    <fieldset><legend>Join as</legend><label><input type="radio" name="role" value="player" checked> Player</label><label><input type="radio" name="role" value="judge"> Judge</label></fieldset>
    <div data-picture></div><div data-approval hidden>Host approval required.</div>
    <button class="primary" type="submit">Join room</button><span role="status"></span></form>`
  const form = container.querySelector('form'),
    picture = form.querySelector('[data-picture]')
  const read = portraitEditor(picture, initial)
  form.onchange = () => {
    form.querySelector('[data-approval]').hidden =
      form.elements.role.value !== 'judge'
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    const { code, nickname, role } = form.elements
    send(
      form.querySelector('[type=submit]'),
      form.querySelector('[role=status]'),
      () =>
        join(code.value.trim(), {
          role: role.value,
          name: nickname.value.trim(),
          avatar: read(),
        }),
    )
  }
}

// Polls must never replace an active stroke, an unsent note or a draft ballot.
const panels = new WeakMap()
export function participantPanel(container, state, action) {
  const key = state.code + '/' + state.role + '/' + state.id
  let view = panels.get(container)
  if (!view || view.key !== key || !container.contains(view.root)) {
    container.innerHTML =
      '<div class="px-form"><div data-task></div><div data-judging hidden></div><div data-portrait></div></div>'
    const root = container.firstElementChild
    view = { key, root, task: root.querySelector('[data-task]') }
    panels.set(container, view)
    if (state.role === 'player' || state.role === 'judge') {
      const player = (
        state.role === 'player' ? state.players : state.judges
      ).find((p) => p.id === state.id)
      if (!player) {
        panels.delete(container)
        return
      }
      const editor = root.querySelector('[data-portrait]')
      const read = portraitEditor(editor, player.avatar)
      editor
        .querySelector('details')
        .insertAdjacentHTML(
          'beforeend',
          '<button type="button" data-save>Save picture</button> <span role="status"></span>',
        )
      const button = editor.querySelector('[data-save]')
      button.onclick = () =>
        send(
          button,
          editor.querySelector('[role=status]'),
          () => view.action('avatar', { avatar: read() }),
          'Picture saved.',
        )
    }
  }
  view.action = action
  if (state.role === 'player') playerTask(view, state)
  const task = view.root.querySelector('[data-judging]')
  task.hidden =
    state.role === 'player' && !(state.phase === 'judging' && state.canJudge)
  if (!task.hidden) {
    const judge = (view.judge ??= { task })
    judge.action = action
    judge.refresh = () => judgeTask(judge, state)
    judge.refresh()
  }
}
function playerTask(view, state) {
  const p = state.players.find((p) => p.id === state.id)
  if (!p) return
  // Keep the same link field across the deadline so a draft survives.
  const judging = state.phase === 'judging'
  const active =
    state.canSubmit !== false &&
    (state.phase === 'running' || state.phase === 'paused' || judging)
  const phase = active ? 'build/' + state.drawId : state.phase
  if (view.phase !== phase) {
    view.phase = phase
    const tips = {
      lobby: state.config.mixed
        ? 'You can judge other entries.'
        : 'Waiting for the spin.',
      spinning: 'Get ready!',
      results: 'The results are in.',
    }
    view.task.innerHTML =
      `<strong>${escape(p.name)}</strong>` +
      (active
        ? `
      <form class="px-update">
      <label>Progress <output>${p.progress}%</output><input name="progress" type="range" min="0" max="100" value="${Number(p.progress)}"></label>
      <label>Project update<input name="note" maxlength="240" placeholder="What’s new?" value="${escape(p.note)}"></label>
      <label><span data-link-label>${state.config.kind && state.config.kind !== 'code' ? 'Link (optional)' : 'Demo link (optional)'}</span><input name="url" inputmode="url" autocapitalize="none" spellcheck="false" maxlength="2048" placeholder="https://" value="${escape(p.url)}"></label>
      <div data-submission></div>
      <button type="submit" class="primary">Share progress</button><span role="status"></span></form>`
        : tips[phase]
          ? `<p>${tips[phase]}</p>`
          : '')
    if (active) {
      const form = view.task.querySelector('form'),
        status = form.querySelector('[role=status]')
      const { progress, note, url } = form.elements
      view.submission = submissionEditor(form, state, p)
      form.oninput = () => {
        form.querySelector('output').value = progress.value + '%'
        status.textContent = ''
      }
      form.onsubmit = (e) => {
        e.preventDefault()
        send(
          form.querySelector('[type=submit]'),
          status,
          async () => {
            const submission = view.submission
            const changes = submission.read()
            const data = { url: normalizeLink(url.value), ...changes }
            if (!form.hasAttribute('data-late')) {
              data.progress = Number(progress.value)
              data.note = note.value.trim()
            }
            await view.action('update', data)
            submission.saved(changes)
          },
          'Shared with the room.',
        )
      }
    }
  }
  if (p.team) {
    const group = projects(state.players).find((g) => g.id === projectId(p))
    view.task.querySelector('strong').textContent = group.name
  } else if (p.late) {
    view.task.querySelector('strong').textContent = p.name + ' · Late'
  }
  let matchup = view.task.querySelector('[data-matchup]')
  if (!matchup) {
    matchup = document.createElement('div')
    matchup.dataset.matchup = ''
    view.task.querySelector('strong').after(matchup)
  }
  const id = projectId(p)
  const match = state.bracket?.[state.stage - 1]?.find(
    (m) => m.a === id || m.b === id,
  )
  const opponent = match && (match.a === id ? match.b : match.a)
  matchup.textContent =
    !state.bracket?.length || state.phase === 'results'
      ? ''
      : !match
        ? 'Out of the bracket'
        : !opponent
          ? 'Bye · You advance automatically'
          : 'Against ' +
            projects(state.players).find((e) => e.id === opponent)?.name
  if (active) {
    const button = view.task.querySelector('[type=submit]')
    const form = view.task.querySelector('form')
    const { progress, note } = form.elements
    if (judging && !form.hasAttribute('data-late')) {
      progress.closest('label').hidden = note.closest('label').hidden = true
      form.setAttribute('data-late', '')
      view.submission.setLate(true)
      view.task.querySelector('[data-link-label]').textContent =
        'Link or file · Changes count as late'
      view.task.querySelector('[role=status]').textContent = ''
      button.disabled = false
      button.textContent = 'Submit work'
    }
    if (state.phase === 'paused') {
      button.disabled = true
      button.textContent = 'Round paused'
    } else if (button.textContent === 'Round paused') {
      button.disabled = false
      button.textContent = 'Share progress'
    }
  }
}

function judgeTask(view, state) {
  const players = projects(state.players).filter(
    (p) => !state.eligibleIds || state.eligibleIds.includes(p.id),
  )
  const eligible = state.canJudge || state.role === 'host'
  if (
    state.role === 'judge' &&
    state.approved &&
    state.config.mixed &&
    state.phase === 'lobby' &&
    state.round === 1 &&
    state.stage === 1
  ) {
    if (view.phase !== 'play')
      view.task.innerHTML = '<button data-do="play">Play and judge</button>'
    view.phase = 'play'
    return
  }
  const mode =
    state.phase === 'results'
      ? 'Voting has closed.'
      : !eligible
        ? 'Awaiting host approval.'
        : state.phase !== 'judging'
          ? 'Voting opens at zero.'
          : 'vote'
  const round = state.drawId || state.start
  if (mode !== 'vote') {
    if (view.phase !== mode) view.task.textContent = mode
    view.phase = mode
    view.write = null
    return
  }
  if (!view.write || view.round !== round) {
    view.round = round
    view.card = null
    view.task.innerHTML =
      '<form class="write-in"><input required maxlength="32" aria-label="Write-in name" placeholder="Name or team"><button>Add write-in</button><span role="status"></span></form><div data-ranking></div>'
    view.write = view.task.querySelector('.write-in')
    const input = view.write.querySelector('input')
    view.write.onsubmit = (e) => {
      e.preventDefault()
      const name = input.value.trim()
      if (!name) return
      send(
        view.write.querySelector('button'),
        view.write.querySelector('[role=status]'),
        async () => {
          await view.action('writeIn', { name, drawId: round })
          input.value = ''
          input.focus()
        },
        '',
      )
    }
    view.phase = null
  }
  view.write.hidden = state.canWriteIn === false
  const target = view.task.querySelector('[data-ranking]')
  if (state.canJudge && players.length) {
    if (state.config.metrics?.length)
      return scorecard(view, target, state, players, escape)
    if (state.config.format === 'bracket')
      return matchBallot(view, target, state, players, escape, send)
  }
  const key = JSON.stringify([
    state.canJudge,
    players.map((p) => [p.id, p.name]),
  ])
  if (view.phase === key) return
  const previous = target.querySelectorAll('select')
  const draft = previous.length
    ? [...previous].map((s) => s.value)
    : state.ballot || []
  view.phase = key
  if (!state.canJudge || !players.length) {
    if (view.card) view.card.key = null
    target.replaceChildren()
    return
  }
  const options = players
    .map((p) => `<option value="${escape(p.id)}">${escape(p.name)}</option>`)
    .join('')
  target.innerHTML = `<form class="px-update"><strong>Rank the projects</strong>
    <span>Edit until results are revealed.</span>
    ${['1st · 3 points', '2nd · 2 points', '3rd · 1 point']
      .slice(0, players.length)
      .map(
        (label, i) =>
          `<label>${label}<select ${i ? '' : 'required'}><option value="">Choose a project</option>${options}</select></label>`,
      )
      .join('')}
    <button type="submit" class="primary">${state.ballot?.length ? 'Update vote' : 'Cast vote'}</button>
    <span role="status">${state.ballot?.length ? 'Vote recorded.' : ''}</span></form>`
  const form = target.querySelector('form'),
    selects = [...form.querySelectorAll('select')],
    status = form.querySelector('[role=status]'),
    button = form.querySelector('button')
  selects.forEach((s, i) => {
    if (players.some((p) => p.id === draft[i])) s.value = draft[i]
  })
  function sync() {
    const ids = selects.map((s) => s.value)
    for (const s of selects)
      for (const o of s.options)
        o.disabled = !!o.value && o.value !== s.value && ids.includes(o.value)
  }
  sync()
  form.onchange = () => {
    sync()
    status.textContent = ''
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    const ids = selects.map((s) => s.value),
      ballot = ids.filter(Boolean)
    if (ids.slice(0, ballot.length).includes('')) {
      status.textContent = 'Fill in each place in order.'
      return
    }
    send(
      button,
      status,
      async () => {
        await view.action('vote', { ballot, drawId: state.drawId })
        button.textContent = 'Update vote'
      },
      'Vote recorded.',
    )
  }
}
