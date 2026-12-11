// Use an isolated room and intercept the sample Google document.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const base = process.env.BASE_URL || 'http://localhost:8787'
async function post(path, data) {
  const response = await fetch(base + '/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  const result = await response.json()
  assert.ok(response.ok, result.error)
  return result
}
const host = await post('create', {
  config: {
    kind: 'art',
    minutes: 5,
    graceSeconds: 0,
    wheels: ['a', 'b', 'c'].map((label) => ({ label, items: [label] })),
  },
})
const act = (type) => post(host.code + '/action', { type, token: host.token })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const player = await browser.newPage({
    viewport: { width: 320, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  const viewer = await browser.newPage()
  for (const [i, p] of [player, viewer].entries()) {
    p.setDefaultTimeout(20000)
    await p.route('https://docs.google.com/**', (route) => route.abort())
    await p.goto(base + '/?join=' + host.code)
    await p.fill('[name=nickname]', 'Artist ' + i)
    await p.click('.px-join [type=submit]')
    await p.locator('#board').waitFor()
  }
  await act('spin')
  const tools = player.locator('[data-submission]')
  await tools.locator('input[type=file]').setInputFiles('public/bliss.jpeg')
  await tools.locator('img').evaluate((image) => image.decode())
  assert(
    await player.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  )
  await player.fill(
    '[name=url]',
    'https://docs.google.com/document/d/sample/edit?usp=sharing',
  )
  await tools.locator('iframe').waitFor()
  assert.equal(
    await tools.locator('iframe').getAttribute('src'),
    'https://docs.google.com/document/d/sample/preview',
  )
  await player.getByRole('button', { name: 'Share progress' }).click()
  await viewer.click('[data-do=present]')
  await viewer
    .locator('.submission-view img')
    .evaluate((image) => image.decode())
  await viewer.locator('.submission-view iframe').waitFor()
  await viewer.click('#close')
  await player.reload()
  await tools.locator('img').evaluate((image) => image.decode())
  const script = 'Scene one.\n<script>throw new Error()</script>'
  await tools
    .locator('input[type=file]')
    .setInputFiles({
      name: 'scene.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(script),
    })
  await tools.locator('textarea').waitFor()
  await act('finish')
  await player.getByRole('button', { name: 'Submit work' }).click()
  await viewer
    .locator('#board')
    .getByText(/Artist 0 · Late/)
    .waitFor()
  await viewer.click('[data-do=present]')
  assert.equal(
    await viewer.locator('.submission-view pre').textContent(),
    script,
  )
  assert.equal(await viewer.locator('.submission-view script').count(), 0)
  console.log(
    'Photo upload, narrow preview, document URL, reload, late replacement and plain-text presentation passed.',
  )
} finally {
  await browser.close()
}
