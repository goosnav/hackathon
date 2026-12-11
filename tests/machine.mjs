// Run against an isolated Worker. Only the last check creates a room.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = process.env.BASE_URL || 'http://localhost:8787'
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
})
const errors = []
async function device(width, reducedMotion = 'no-preference') {
  const page = await browser.newPage({
    viewport: { width, height: 820 },
    isMobile: width < 600,
    hasTouch: width < 600,
    reducedMotion,
  })
  page.setDefaultTimeout(18000)
  page.on('pageerror', (e) => errors.push(e.message))
  return page
}
async function post(path, body) {
  const response = await fetch(new URL('/api/' + path, base), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const state = await response.json()
  assert.ok(response.ok, state.error)
  return state
}
async function appearance(board) {
  return board.locator('.hr-viewport > .hr-face').evaluateAll((faces) =>
    faces.map((face) => {
      const model = face.querySelector('.hr-model')
      const css = getComputedStyle(model)
      return {
        text: face.querySelector('strong').textContent,
        id: model.dataset.model,
        image: css.backgroundImage,
        position: css.backgroundPosition,
        size: css.backgroundSize,
      }
    }),
  )
}
async function fixture(page) {
  // Use the served renderer and page CSS in the actual machine's container.
  await page.goto(base)
  await page.locator('#reels .hr-board').waitFor()
  await page.evaluate(async () => {
    const { defaultConfig, renderReels } = await import('/reels.js')
    const { activities, creativeLists } = await import('/presets.js')
    const clock = Date.now()
    window.drawFixture = (kind, turn = 0, phase = 'running') => {
      let wheels
      if (kind === 'code') wheels = defaultConfig.wheels
      else if (kind === 'custom') {
        wheels = ['Invented widget', 'Postal district', 'Random word'].map(
          (label, i) => ({
            label,
            ...(i === 2 ? { source: 'dictionary' } : {}),
            items:
              i === 2
                ? []
                : Array.from(
                    { length: 12 },
                    (_, j) => `R&${j} <${label}> ${i}`,
                  ),
          }),
        )
      } else
        wheels = activities[kind].labels.map((label) => ({
          label,
          items: creativeLists[label],
        }))
      const picks = wheels.map((w) =>
        w.items.length
          ? w.items[turn % w.items.length]
          : ['florescence', 'porringer', 'mistral', 'serein'][turn % 4],
      )
      renderReels(document.getElementById('reels'), {
        config: { ...defaultConfig, kind, wheels },
        picks,
        phase,
        drawId: 'fixture-' + turn,
        start: clock + 5000,
        now: clock,
      })
      return picks
    }
  })
}
async function variety(page) {
  await fixture(page)
  const board = page.locator('#reels')
  const all = new Map()
  let sample
  for (const kind of ['code', 'script', 'poetry', 'story', 'art', 'custom']) {
    const perColumn = [new Set(), new Set(), new Set()]
    for (let turn = 0; turn < 12; turn++) {
      const picks = await page.evaluate(
        ([k, t]) => drawFixture(k, t),
        [kind, turn],
      )
      const faces = await appearance(board)
      assert.deepEqual(
        faces.map((f) => f.text),
        picks,
      )
      for (const [i, f] of faces.entries()) {
        assert.ok(f.id, 'Missing model ID for ' + f.text)
        assert.match(f.image, /^url\(/, 'Missing CSS image for ' + f.text)
        perColumn[i].add(f.id)
        const style = JSON.stringify([f.image, f.position, f.size])
        if (all.has(f.id))
          assert.equal(style, all.get(f.id), 'Sprite cell changed')
        all.set(f.id, style)
      }
      if (kind === 'custom' && turn === 3) sample = faces
    }
    for (const ids of perColumn)
      assert.ok(ids.size > 1, kind + ' has a column stuck on one model')
  }
  assert.ok(all.size >= 12, 'Expected variety across the activities')
  assert.equal(
    new Set(all.values()).size,
    all.size,
    'Different IDs share artwork',
  )
  // A decoded, nonempty cell per ID catches transparent and duplicated tiles
  // that URL and computed-position checks alone cannot distinguish.
  const atlas = await page.evaluate(async () => {
    const { machineArt, artAtlas } = await import('/machine/art.js')
    const { url, columns, rows, cell } = artAtlas
    const address = new URL(url, location)
    if (address.origin !== location.origin) throw Error('Art must be local')
    const image = new Image()
    image.src = address.href
    await image.decode()
    if (
      image.naturalWidth !== columns * cell ||
      image.naturalHeight !== rows * cell
    )
      throw Error('Image dimensions do not match the sprite manifest')
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = cell
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    const seen = new Set()
    for (const { id, index } of machineArt) {
      ctx.clearRect(0, 0, cell, cell)
      ctx.drawImage(
        image,
        (index % columns) * cell,
        Math.floor(index / columns) * cell,
        cell,
        cell,
        0,
        0,
        cell,
        cell,
      )
      const pixels = ctx.getImageData(0, 0, cell, cell).data
      if (!pixels.some((v, i) => i % 4 === 3 && v))
        throw Error('Empty sprite: ' + id)
      const hash = Array.from(
        new Uint8Array(await crypto.subtle.digest('SHA-256', pixels)),
      ).join(',')
      if (seen.has(hash)) throw Error('Duplicate sprite: ' + id)
      seen.add(hash)
    }
    return { url: address.href, ids: machineArt.map((m) => m.id) }
  })
  for (const [id, style] of all) {
    assert.ok(
      JSON.parse(style)[0].includes(atlas.url),
      'Visible sprite must use the checked atlas',
    )
    assert.ok(atlas.ids.includes(id), 'Unknown sprite ID: ' + id)
  }
  await page.evaluate(() => drawFixture('custom', 3))
  assert.deepEqual(
    await appearance(board),
    sample,
    'Re-render changed selection',
  )
  console.log(
    `${all.size} distinct sprite cells across six activities and custom/dictionary text.`,
  )
}
async function narrowAndReduced(page) {
  await fixture(page)
  const picks = await page.evaluate(() => drawFixture('custom', 2, 'spinning'))
  const board = page.locator('#reels')
  assert.deepEqual(
    (await appearance(board)).map((f) => f.text),
    picks,
  )
  assert.equal(await board.locator('.hr-rolling, .hr-strip').count(), 0)
  assert.ok(await board.locator('.hr-model').first().isVisible())
  assert.ok(
    await page.evaluate(() => {
      const fits = (el) => {
        const r = el.getBoundingClientRect()
        return r.width > 0 && r.left >= 0 && r.right <= innerWidth + 1
      }
      return (
        innerWidth === 320 &&
        document.documentElement.scrollWidth <= 320 &&
        [
          ...document.querySelectorAll(
            '#reels .hr-label, #reels .hr-model, #reels strong',
          ),
        ].every(fits)
      )
    }),
    'Machine overflow at 320px',
  )
  console.log('320px viewport and instant reduced-motion result passed.')
}
async function liveSpin(page) {
  const config = await page.evaluate(
    async () => (await import('/reels.js')).defaultConfig,
  )
  const room = await post('create', { config: { ...config, graceSeconds: 60 } })
  await page.addInitScript(
    ({ code, token }) =>
      localStorage.setItem(
        'hackathon.room.' + code,
        JSON.stringify({ token, role: 'host' }),
      ),
    { code: room.code, token: room.token },
  )
  await page.goto(base + '/?room=' + room.code)
  const board = page.locator('#reels')
  const result = page.waitForResponse(
    (r) =>
      r.url().endsWith('/' + room.code + '/action') &&
      r.request().postDataJSON()?.type === 'spin',
  )
  await page.locator('[data-do=spin]').click()
  const spin = await (await result).json()
  assert.equal(spin.picks.length, 3)
  await board.locator('.hr-rolling').first().waitFor()
  const roll = await board
    .locator('.hr-strip .hr-model')
    .evaluateAll((nodes) => nodes.map((n) => n.dataset.model))
  assert.ok(new Set(roll).size > 3, 'Rolling strip must show different models')
  const endFaces = await board
    .locator('.hr-strip .hr-face:last-child')
    .evaluateAll((faces) =>
      faces.map((f) => [
        f.querySelector('strong').textContent,
        f.querySelector('.hr-model').dataset.model,
      ]),
    )
  assert.deepEqual(
    endFaces,
    (await appearance(board)).map((f) => [f.text, f.id]),
    'Last animated face must match the landed face',
  )
  await board.locator('.hr-rolling').first().waitFor({ state: 'hidden' })
  const landed = await appearance(board)
  assert.deepEqual(
    landed.map((f) => f.text),
    spin.picks,
    'Landing differs from server draw',
  )
  // A join changes the server version and wakes the host’s poll immediately.
  const roster = page.waitForResponse(
    (r) => r.url().endsWith('/' + room.code + '/state') && r.status() === 200,
  )
  await post(room.code + '/join', { name: 'Spotter', role: 'player' })
  await roster
  await page
    .locator('#board')
    .getByText('Spotter', { exact: false })
    .first()
    .waitFor()
  assert.deepEqual(
    await appearance(board),
    landed,
    'Poll changed a landed result',
  )
  await page.reload()
  await page.waitForFunction(
    (pick) =>
      document.querySelector('#reels .hr-viewport > .hr-face strong')
        ?.textContent === pick,
    spin.picks[0],
  )
  assert.deepEqual(
    await appearance(board),
    landed,
    'Reload changed a landed result',
  )
  console.log(
    'Live spin landed on all three server picks and survived a poll and reload.',
  )
}
try {
  const desktop = await device(1280)
  await variety(desktop)
  await narrowAndReduced(await device(320, 'reduce'))
  await liveSpin(desktop)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
