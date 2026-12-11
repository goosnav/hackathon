// Uploaded bytes never enter the roster or a polling response.
async function loadFile(state, player) {
  const response = await fetch('/api/' + state.code + '/attachment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      token: state.token,
      id: player.id,
      revision: player.attachment.id,
    }),
    signal: AbortSignal.timeout(20000),
  })
  const file = await response.json()
  if (!response.ok) throw new Error(file.error || 'Could not load submission.')
  return file
}

function linkPreview(root, value) {
  root.replaceChildren()
  let url
  try {
    url = new URL(value)
  } catch {
    return
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password
  )
    return
  const link = document.createElement('a')
  link.href = url.href
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.textContent =
    url.host + (url.pathname === '/' ? '' : url.pathname) + ' ↗'
  root.append(link)
  if (url.hostname !== 'docs.google.com') return
  const match = url.pathname.match(
    /^\/(document|spreadsheets|presentation)\/(?:u\/\d+\/)?d\/([\w-]+)(?:\/|$)/,
  )
  if (!match) return
  const [, kind, id] = match
  const preview = new URL(
    'https://docs.google.com/' +
      kind +
      '/d/' +
      id +
      (kind === 'presentation' ? '/embed' : '/preview'),
  )
  for (const key of ['resourcekey', 'gid'])
    if (url.searchParams.has(key))
      preview.searchParams.set(key, url.searchParams.get(key))
  const frame = document.createElement('iframe')
  frame.title = 'Google document preview'
  frame.referrerPolicy = 'no-referrer'
  frame.sandbox = 'allow-scripts allow-same-origin'
  frame.src = preview.href
  root.append(frame)
}

function filePreview(root, file) {
  root.replaceChildren()
  if (file?.type === 'photo') {
    const image = document.createElement('img')
    image.alt = 'Submitted image'
    image.onerror = () => {
      root.textContent = 'Could not display picture.'
    }
    image.src = 'data:image/jpeg;base64,' + file.content
    root.append(image)
  } else if (file?.type === 'text') {
    const text = document.createElement('pre')
    text.textContent = file.content
    root.append(text)
  }
}

export function submissionButton(player) {
  if (!player.attachment && !player.url) return ''
  return (
    '<button type="button" data-do="present" data-id="' +
    player.id +
    '">View</button>'
  )
}

export async function presentSubmission(root, state, player) {
  const pane = document.createElement('div')
  pane.className = 'submission-view'
  const file = document.createElement('div')
  const link = document.createElement('div')
  pane.append(file, link)
  root.replaceChildren(pane)
  linkPreview(link, player.url)
  if (!player.attachment) return
  file.textContent = 'Loading…'
  try {
    filePreview(file, await loadFile(state, player))
  } catch (error) {
    file.textContent = error.message || 'Could not open submission.'
  }
}

async function readUpload(file) {
  if (file.type.startsWith('image/')) {
    if (file.size > 24 * 1024 * 1024 || file.type.includes('svg'))
      throw new Error('Choose a JPG, PNG or WebP up to 24 MB.')
    let bitmap
    try {
      bitmap = await createImageBitmap(file)
    } catch {
      throw new Error('Cannot open this photo. Try JPG or PNG.')
    }
    try {
      const canvas = document.createElement('canvas')
      for (const limit of [1920, 1440, 1080, 800]) {
        const scale = Math.min(1, limit / Math.max(bitmap.width, bitmap.height))
        canvas.width = Math.max(1, Math.round(bitmap.width * scale))
        canvas.height = Math.max(1, Math.round(bitmap.height * scale))
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = 'white'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
        const content = canvas.toDataURL('image/jpeg', 0.9).split(',')[1]
        if (content && content.length <= 720000)
          return { type: 'photo', content }
      }
      throw new Error('Choose a smaller photo.')
    } finally {
      bitmap.close()
    }
  }
  if (file.size > 240000)
    throw new Error('Choose plain text up to 60,000 characters.')
  let content
  try {
    content = new TextDecoder('utf-8', { fatal: true }).decode(
      await file.arrayBuffer(),
    )
  } catch {
    throw new Error('Use a photo, plain text or a shared link.')
  }
  if (!content.trim() || content.length > 60000 || content.includes('\0'))
    throw new Error('Choose plain text up to 60,000 characters.')
  return { type: 'text', content }
}

export function normalizeLink(value) {
  const link = value.trim()
  return link && !link.includes('://') ? 'https://' + link : link
}

export function submissionEditor(form, state, player) {
  const box = form.querySelector('[data-submission]')
  box.innerHTML = `
    <div class="submission-link"></div>
    <div class="submission-tools">
      <button type="button" data-upload>Attach file…</button>
      <input type="file" hidden accept="image/*,text/plain,.txt,.md,.fountain,.py,.js,.csv">
      <button type="button" data-write>Write text</button>
      <button type="button" data-remove hidden>Remove</button>
    </div>
    <textarea hidden rows="8" maxlength="60000" aria-label="Submission text" placeholder="Type or paste your work"></textarea>
    <div class="submission-preview"></div>
    <small role="alert"></small>`
  const picker = box.querySelector('input'),
    text = box.querySelector('textarea'),
    preview = box.querySelector('.submission-preview'),
    link = box.querySelector('.submission-link'),
    error = box.querySelector('small'),
    remove = box.querySelector('[data-remove]'),
    write = box.querySelector('[data-write]'),
    url = form.elements.url
  let file,
    savedFile,
    loading = false,
    late = false,
    timer
  function controls() {
    const changed = file !== savedFile
    remove.textContent = changed ? 'Undo' : 'Remove'
    remove.hidden = !changed && (late || !file)
    write.hidden = !text.hidden
  }
  function edit(next) {
    file = next
    error.textContent = ''
    text.hidden = next?.type !== 'text'
    text.value = text.hidden ? '' : next.content
    filePreview(preview, text.hidden ? file : null)
    controls()
  }
  text.oninput = () => {
    file = { type: 'text', content: text.value }
    controls()
  }
  write.onclick = () => {
    edit({ type: 'text', content: '' })
    text.focus()
  }
  remove.onclick = () => edit(file === savedFile ? null : savedFile)
  box.querySelector('[data-upload]').onclick = () => picker.click()
  picker.onchange = async () => {
    const selected = picker.files[0]
    if (!selected || loading) return
    picker.value = ''
    loading = true
    error.textContent = 'Opening…'
    try {
      const next = await readUpload(selected)
      edit(next)
    } catch (e) {
      error.textContent = e.message
    } finally {
      loading = false
    }
  }
  url.addEventListener('input', () => {
    clearTimeout(timer)
    timer = setTimeout(() => linkPreview(link, normalizeLink(url.value)), 350)
  })
  linkPreview(link, normalizeLink(url.value))
  if (player.attachment) {
    preview.textContent = 'Loading…'
    loadFile(state, player)
      .then((saved) => {
        if (savedFile !== undefined) return
        savedFile = saved
        if (file === undefined) edit(saved)
        else controls()
      })
      .catch(() => {
        if (file === undefined)
          preview.textContent =
            'Could not load the saved file. Reopen to retry.'
      })
  } else if (['script', 'story', 'poetry'].includes(state.config.kind)) {
    text.hidden = false
    controls()
  }
  return {
    setLate(value) {
      if (late === value) return
      late = value
      if (late && file === null) edit(savedFile)
      else controls()
    },
    saved(changes) {
      if (changes.file !== undefined) savedFile = changes.file
      controls()
    },
    read() {
      if (loading) throw new Error('Wait for the file to open.')
      if (file === savedFile) return {}
      if (file?.type === 'text' && !file.content.trim())
        throw new Error('Enter text or attach a file.')
      return { file }
    },
  }
}
