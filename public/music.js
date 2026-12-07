// Only the projector starts automatically. Native YouTube controls remain
// available when a browser requires a second gesture for audible playback.
export function radio(root) {
  const mix = root.querySelector('#mix'),
    custom = root.querySelector('#custom')
  const video = root.querySelector('#video'),
    watch = root.querySelector('#watch')
  const tracks = [...mix.options]
    .map((o) => o.value)
    .filter((id) => /^[\w-]{11}$/.test(id))
  let choice = 'shuffle',
    started = '',
    last = ''
  try {
    choice = JSON.parse(localStorage.getItem('hackathon.radio')) || choice
  } catch {}
  function playlist() {
    if (choice !== 'shuffle') return [choice]
    const list = [...tracks]
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[list[i], list[j]] = [list[j], list[i]]
    }
    if (list[0] === last) list.push(list.shift())
    return list
  }
  function play() {
    if (choice === 'off') return
    const [id, ...rest] = playlist()
    last = id
    watch.href = 'https://www.youtube.com/watch?v=' + id
    const frame = document.createElement('iframe')
    frame.title = 'Lock-in radio on YouTube'
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
    frame.referrerPolicy = 'strict-origin-when-cross-origin'
    frame.src =
      'https://www.youtube-nocookie.com/embed/' +
      id +
      '?autoplay=1&playsinline=1&loop=1&playlist=' +
      (rest.join(',') || id)
    video.replaceChildren(frame)
  }
  function cue(value) {
    choice =
      ['shuffle', 'off'].includes(value) || /^[\w-]{11}$/.test(value)
        ? value
        : 'shuffle'
    try {
      localStorage.setItem('hackathon.radio', JSON.stringify(choice))
    } catch {}
    mix.value =
      tracks.includes(choice) || ['shuffle', 'off'].includes(choice)
        ? choice
        : 'custom'
    custom.hidden = mix.value !== 'custom'
    video.replaceChildren()
    watch.parentElement.hidden = choice === 'off'
    if (choice === 'off') return
    const id = choice === 'shuffle' ? tracks[0] : choice
    watch.href = 'https://www.youtube.com/watch?v=' + id
    const button = document.createElement('button')
    button.setAttribute('aria-label', 'Play music')
    button.style.setProperty(
      '--cover',
      'url(https://i.ytimg.com/vi/' + id + '/hqdefault.jpg)',
    )
    button.innerHTML = '<span>▶ Play</span>'
    button.onclick = play
    video.append(button)
  }
  mix.onchange = () => {
    custom.hidden = mix.value !== 'custom'
    if (custom.hidden) cue(mix.value)
    else custom.firstElementChild.focus()
  }
  const input = custom.querySelector('input')
  input.oninput = () => input.setCustomValidity('')
  custom.onsubmit = (e) => {
    e.preventDefault()
    let id = input.value.trim()
    try {
      const u = new URL(id)
      id =
        u.searchParams.get('v') || u.pathname.split('/').filter(Boolean).pop()
    } catch {}
    if (!/^[\w-]{11}$/.test(id)) {
      input.setCustomValidity('Enter a YouTube video link.')
      input.reportValidity()
      return
    }
    cue(id)
    play()
  }
  cue(choice)
  return (s) => {
    if (s.role !== 'host' || s.phase !== 'running') return
    const round = s.drawId || String(s.start)
    if (started === round) return
    started = round
    if (!video.querySelector('iframe') || choice === 'shuffle') play()
  }
}
