import { submissionButton } from './submissions.js'

function evidence(entry, escape) {
  return entry.members
    .map((p) => {
      const link = p.url
        ? `<a target="_blank" rel="noopener noreferrer" href="${escape(p.url)}">Open link ↗</a>`
        : ''
      return link || p.attachment
        ? `<div class="evidence">${entry.members.length > 1 ? escape(p.name) : ''} ${link} ${submissionButton(p)}</div>`
        : ''
    })
    .join('')
}

// Drafts belong to one ballot and survive live room updates and entry switches.
export function scorecard(view, target, state, entries, escape) {
  const metrics = state.config.metrics
  const card = (view.card ??= { drafts: new Map() })
  const ratings = state.ratings || {}
  const current =
    entries.find((e) => e.id === card.id) ||
    entries.find((e) => !ratings[e.id]) ||
    entries[0]
  card.id = current.id
  const saved = entries.filter((e) => ratings[e.id]).length
  const values = card.drafts.get(current.id) || ratings[current.id] || []
  const key = JSON.stringify([
    current.id,
    entries.map((e) => [e.id, e.name, !!ratings[e.id]]),
    current.members.map((p) => [p.url, p.attachment]),
    card.busy,
    card.message,
  ])
  if (key === card.key) return
  card.key = key
  target.innerHTML = `<form class="px-update scorecard">
    <label>Score projects · ${saved}/${entries.length}<select name="entry">${entries.map((e) => `<option value="${escape(e.id)}">${ratings[e.id] ? '✓ ' : ''}${escape(e.name)}</option>`).join('')}</select></label>
    ${evidence(current, escape)}
    ${metrics.map(({ name, weight }, i) => `<fieldset><legend>${escape(name)} <small>${weight ? '×' + weight : '(unweighted)'}</small></legend><div class="marks">${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="m${i}" value="${n}" ${weight ? 'required' : ''} ${values[i] === n ? 'checked' : ''}>${n}</label>`).join('')}</div></fieldset>`).join('')}
    <button class="primary" type="submit">Save scores</button><span role="status"></span></form>`
  const form = target.querySelector('form')
  form.elements.entry.value = current.id
  form.querySelector('[role=status]').textContent = card.message || ''
  for (const control of form.elements) control.disabled = !!card.busy
  const read = () => metrics.map((_, i) => Number(form.elements['m' + i].value))
  form.onchange = (e) => {
    card.message = ''
    if (e.target === form.elements.entry) {
      card.id = e.target.value
      view.refresh()
    } else {
      card.drafts.set(current.id, read())
      form.querySelector('[role=status]').textContent = ''
    }
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (card.busy) return
    const scores = read()
    card.busy = true
    card.message = 'Saving…'
    view.refresh()
    try {
      await view.action('vote', {
        drawId: state.drawId,
        ratings: { [current.id]: scores },
      })
      card.drafts.delete(current.id)
      card.id =
        entries.find((p) => p.id !== current.id && !ratings[p.id])?.id ||
        current.id
      card.message = 'Saved · ' + current.name
    } catch (err) {
      card.message = err.message
    } finally {
      card.busy = false
      view.refresh()
    }
  }
}

export function matchBallot(view, target, state, entries, escape, send) {
  const byId = new Map(entries.map((e) => [e.id, e]))
  const matches = (state.bracket[state.stage - 1] || []).filter(
    (m) => byId.has(m.a) && byId.has(m.b),
  )
  const key = JSON.stringify([
    entries.map((e) => [
      e.id,
      e.name,
      e.members.map((p) => [p.url, p.attachment]),
    ]),
    matches,
  ])
  if (view.phase === key) return
  view.phase = key
  const draft = [...target.querySelectorAll('input:checked')].map(
    (i) => i.value,
  )
  target.innerHTML = `<form class="px-update match-ballot"><strong>Pick each winner</strong>${matches.map((m, i) => `<fieldset><legend>Match ${i + 1}</legend>${[m.a, m.b].map((id) => `<label><input required type="radio" name="pair${i}" value="${escape(id)}" ${(draft.length ? draft : state.ballot).includes(id) ? 'checked' : ''}>${escape(byId.get(id).name)}</label>${evidence(byId.get(id), escape)}`).join('')}</fieldset>`).join('')}<button type="submit" class="primary">${state.ballot.length ? 'Update vote' : 'Cast vote'}</button><span role="status"></span></form>`
  const form = target.querySelector('form'),
    button = form.querySelector('[type=submit]'),
    status = form.querySelector('[role=status]')
  form.onchange = () => {
    status.textContent = ''
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    const ballot = [...form.querySelectorAll('input:checked')].map(
      (i) => i.value,
    )
    send(
      button,
      status,
      async () => {
        await view.action('vote', { drawId: state.drawId, ballot })
        button.textContent = 'Update vote'
      },
      'Vote recorded.',
    )
  }
}
