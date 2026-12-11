import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { defaultConfig } from '../public/reels.js'

const base = process.env.BASE_URL || 'http://localhost:8787'
async function post(path, data) {
  const response = await fetch(base + '/api/' + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data),
  })
  const s = await response.json()
  assert.ok(response.ok, s.error)
  return s
}
const host = await post('create', {
  config: {
    ...defaultConfig,
    graceSeconds: 0,
    rounds: 2,
    mixed: true,
    metrics: [{ name: 'Creativity', weight: 1 }],
  },
})
const action = (user, type, extra = {}) =>
  post(host.code + '/action', { token: user.token, type, ...extra })
const a = await post(host.code + '/join', { name: 'Pip', role: 'player' })
const j = await post(host.code + '/join', { name: 'Kit', role: 'judge' })
await action(host, 'approve', { id: j.id })
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
})
try {
  const page = await browser.newPage({
    viewport: { width: 320, height: 800 },
    isMobile: true,
    hasTouch: true,
  })
  page.setDefaultTimeout(20000)
  page.on('dialog', (d) => d.accept())
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(({ code, token }) => {
    const key = 'hackathon.room.' + code
    if (!localStorage.getItem(key))
      localStorage.setItem(
        key,
        JSON.stringify({ token, role: 'judge', time: Date.now() }),
      )
  }, j)
  await page.goto(base + '/?room=' + host.code)
  await page.click('[data-do=play]')
  await page.getByText('You can judge other entries.').waitFor()
  for (let round = 1; round <= 2; round++) {
    const { drawId, start, now } = await action(host, 'spin')
    await new Promise((r) => setTimeout(r, start - now + 300))
    await action(host, 'finish', { drawId })
    const card = page.locator('.scorecard')
    await card.waitFor()
    assert.deepEqual(await card.locator('option').allTextContents(), ['Pip'])
    await card.locator('input[value="5"]').check()
    await card.getByText('Save scores').click()
    await card.getByText('Saved · Pip').waitFor()
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    )
    await action(a, 'vote', { drawId, ratings: { [j.id]: [3] } })
    const partial = await action(host, 'vote', {
      drawId,
      ratings: { [a.id]: [4] },
    })
    assert.equal(partial.expected, 3)
    assert.equal(partial.complete, 2)
    const final = await action(host, 'vote', {
      drawId,
      ratings: { [j.id]: [2] },
    })
    assert.equal(final.complete, 3)
    const result = await action(host, 'publish', { drawId })
    assert.equal(result.standings[0].score, 4.5 * round)
    await page.locator('.place.r1').waitFor()
    if (round === 1) await action(host, 'next', { drawId })
  }
  await page.reload()
  await page.locator('.place.r1').filter({ hasText: 'Pip' }).waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Mixed judge conversion, self exclusion, ballot completion and two-round totals passed.',
  )
} finally {
  await browser.close()
}
