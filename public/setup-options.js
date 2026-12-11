import { activities } from './presets.js'
import { config as validate } from './config.js'

export function competitionOptions(
  page,
  content,
  initial,
  onActivity,
  onLoad,
  onSave,
  error,
) {
  const options = document.createElement('div')
  options.className = 'hr-options'
  options.innerHTML = `
    <label>Activity<select name="activity"></select></label>
    <label>Format<select name="format"><option value="regular">Regular rounds</option><option value="bracket">Tournament bracket</option></select></label>
    <label>Rounds<input name="rounds" type="number" min="1" max="10" required></label>
    <label>Games per matchup<input name="games" type="number" min="1" max="10" required></label>`
  page.append(options)
  const get = (name) => options.querySelector('[name=' + name + ']')
  const activity = get('activity'),
    format = get('format'),
    rounds = get('rounds'),
    games = get('games')
  for (const [key, preset] of Object.entries(activities))
    activity.add(new Option(preset.name, key))
  activity.value = initial.kind || 'code'
  format.value = initial.format || 'regular'
  rounds.value = initial.rounds ?? 1
  games.value = initial.games ?? 1

  const judging = document.createElement('div')
  judging.className = 'hr-judging'
  judging.innerHTML = `<label>Judging<select><option value="rank">Rank the top three</option><option value="score">Score by criteria</option></select></label>
    <label class="hr-check"><input type="checkbox">Players can judge other entries</label>
    <label class="hr-check"><input type="checkbox">Shuffle teams each round</label>`
  const [mixed, shuffle] = judging.querySelectorAll('input')
  mixed.checked = initial.mixed ?? false
  shuffle.checked = initial.shuffleTeams ?? false
  const scoring = judging.querySelector('select')
  const advanced = document.createElement('details')
  advanced.className = 'hr-advanced'
  advanced.innerHTML = `<summary>Advanced settings</summary>
    <div class="hr-criteria">
      <div class="hr-criterion"><b>Criterion</b><b>Weight</b></div>
      <div data-rows></div>
      <button type="button" data-add>Add criterion</button>
      <small>A weight of 0 has no effect on rank.</small>
    </div>
    <div class="hr-files"><button type="button" data-save>Save settings file</button>
      <button type="button" data-open>Load settings file</button>
      <input type="file" accept=".json,application/json" hidden></div>`
  content.insertBefore(advanced, error)
  const table = advanced.querySelector('.hr-criteria'),
    rows = table.querySelector('[data-rows]'),
    add = table.querySelector('[data-add]')
  function refreshRows() {
    add.disabled = rows.children.length >= 8
    Array.from(rows.children).forEach((row, i) => {
      row.children[0].setAttribute('aria-label', 'Criterion ' + (i + 1))
      row.children[1].setAttribute('aria-label', 'Weight ' + (i + 1))
      row.children[2].setAttribute('aria-label', 'Remove criterion ' + (i + 1))
      row.children[2].disabled = rows.children.length === 1
    })
  }
  function addRow({ name = '', weight = 1 } = {}) {
    const row = document.createElement('div')
    row.className = 'hr-criterion'
    row.innerHTML =
      '<input maxlength="40" required><input type="number" required min="0" max="100"><button type="button" title="Remove">−</button>'
    row.children[0].value = name
    row.children[1].value = weight
    row.children[2].onclick = () => {
      row.remove()
      refreshRows()
    }
    rows.append(row)
    refreshRows()
    return row
  }
  add.onclick = () => addRow().firstElementChild.focus()
  function sync() {
    const bracket = format.value === 'bracket'
    scoring.options[0].textContent = bracket
      ? 'Pick match winners'
      : 'Rank the top three'
    rounds.disabled = rounds.parentElement.hidden = bracket
    games.disabled = games.parentElement.hidden = !bracket
    shuffle.parentElement.hidden =
      bracket ||
      Number(rounds.value) < 2 ||
      !page.querySelector('[value=random]').checked
    table.hidden = scoring.value === 'rank'
  }
  // Switching activities and switching back should restore unfinished edits.
  const drafts = new Map()
  let kind
  function switchActivity() {
    if (kind)
      drafts.set(kind, { mode: scoring.value, rows: [...rows.children] })
    kind = activity.value
    const draft = drafts.get(kind)
    rows.replaceChildren(...(draft?.rows || []))
    if (draft) scoring.value = draft.mode
    else {
      const metrics =
        kind === (initial.kind || 'code')
          ? initial.metrics || []
          : kind === 'code'
            ? []
            : null
      scoring.value = metrics?.length === 0 ? 'rank' : 'score'
      for (const metric of metrics?.length
        ? metrics
        : activities[kind].metrics.map((name) => ({ name })))
        addRow(metric)
    }
    refreshRows()
    sync()
    onActivity(kind)
  }
  activity.onchange = switchActivity
  page.addEventListener('input', sync)
  scoring.onchange = () => {
    sync()
    if (!table.hidden) advanced.open = true
  }
  const file = advanced.querySelector('input[type=file]')
  advanced.querySelector('[data-open]').onclick = () => file.click()
  file.onchange = async () => {
    const selected = file.files[0]
    file.value = ''
    if (!selected) return
    try {
      if (selected.size > 256 * 1024)
        throw new Error('Settings file is too large.')
      const loaded = validate(JSON.parse(await selected.text()))
      if (content.isConnected) onLoad(loaded)
    } catch (e) {
      error.textContent =
        e instanceof SyntaxError ? 'Choose a valid settings file.' : e.message
    }
  }
  advanced.querySelector('[data-save]').onclick = () => {
    const settings = onSave()
    if (!settings) return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(settings, null, 2)], {
        type: 'application/json',
      }),
    )
    link.download = 'goosnav-' + kind + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
  return {
    mount() {
      page.append(judging)
      switchActivity()
    },
    read() {
      const metrics = table.hidden
        ? []
        : Array.from(rows.children, (row) => ({
            name: row.children[0].value,
            weight: row.children[1].valueAsNumber,
          }))
      const invalid = table.hidden ? null : table.querySelector(':invalid')
      if (invalid) {
        advanced.open = true
        invalid.reportValidity()
        return null
      }
      if (
        metrics.length &&
        (!metrics.some((m) => m.weight > 0) ||
          metrics.some((m) => !m.name.trim()) ||
          new Set(metrics.map((m) => m.name.trim().toLowerCase())).size !==
            metrics.length)
      ) {
        advanced.open = true
        error.textContent =
          'Use distinct names and at least one positive weight.'
        return null
      }
      return {
        kind,
        format: format.value,
        rounds: rounds.disabled ? 1 : rounds.valueAsNumber,
        games: games.disabled ? 1 : games.valueAsNumber,
        mixed: mixed.checked,
        shuffleTeams: !shuffle.parentElement.hidden && shuffle.checked,
        metrics,
      }
    },
  }
}
