// Run with node tests/browser.mjs against npm run dev, or set BASE_URL.
// Each run creates one isolated room that expires under the normal room policy.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = process.env.BASE_URL || 'http://localhost:8787'
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
})
const errors = []
async function device(width = 1280) {
  const mobile = width < 600
  const page = await browser.newPage({
    viewport: { width, height: 800 },
    isMobile: mobile,
    hasTouch: mobile,
  })
  page.setDefaultTimeout(24000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('dialog', (d) => d.accept())
  return page
}
async function fits(page) {
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
    'Horizontal overflow on ' + page.url(),
  )
}
const click = (page, type) => page.locator('[data-do="' + type + '"]').click()
try {
  const host = await device()
  await host.goto(base)
  await click(host, 'create')
  await host.getByLabel('Round length (minutes)').fill('0.5')
  await host.getByLabel('Grace period (seconds)').fill('20')
  const next = host.getByRole('button', { name: 'Next >' })
  await next.click()
  await host.getByLabel('AI assistants').selectOption('No AI coding assistants')
  await host.getByLabel('Language').selectOption('Python only')
  await host.getByLabel('Other rules (one per line)').fill('Sell to a goose')
  await host.getByLabel('Show rules on TV').uncheck()
  await next.click()
  const entries = ['a tiny shop', 'night owls', 'sell a membership']
  for (const [i, value] of entries.entries()) {
    await host.getByText('Edit entries').nth(i).click()
    await host.locator('.hr-edit-reel textarea').nth(i).fill(value)
  }
  await host.getByRole('button', { name: 'Create room' }).click()
  await host.waitForURL(/\?room=\d{6}$/)
  await host.locator('#invite svg').waitFor()
  const code = new URL(host.url()).searchParams.get('room')
  console.log('Created isolated room on', base)
  async function join(name, role, paint = false) {
    const page = await device(paint ? 320 : 390)
    if (paint) {
      await page.goto(base)
      await page.fill('#digits', code)
      await page.click('#entry button')
    } else await page.goto(base + '/?join=' + code)
    await page.fill('[name=nickname]', name)
    await page.check('input[value=' + role + ']')
    let portrait
    if (paint) {
      await page.tap('.px-editor > summary')
      const preview = page.locator('summary .pixel-avatar')
      const initial = await preview.getAttribute('src')
      const canvas = page.locator('canvas')
      // The starter has a red ember from the storefront fire goose.
      assert.deepEqual(
        await canvas.evaluate((el) =>
          Array.from(el.getContext('2d').getImageData(90, 30, 1, 1).data),
        ),
        [237, 32, 56, 255],
      )
      await page.tap('[data-random]')
      assert.notEqual(await preview.getAttribute('src'), initial)
      await page.tap('[data-undo]')
      assert.equal(await preview.getAttribute('src'), initial)
      await page.tap('[data-clear]')
      assert.deepEqual(
        await canvas.evaluate((el) =>
          Array.from(el.getContext('2d').getImageData(90, 30, 1, 1).data),
        ),
        [255, 255, 255, 255],
      )
      await page.tap('[data-color="4"]')
      await page.tap('canvas')
      portrait = await preview.getAttribute('src')
      await fits(page)
    }
    await page.click('.px-join [type=submit]')
    await page.waitForURL(/\?room=\d{6}$/)
    await page.locator('#board').waitFor()
    if (paint)
      assert.equal(
        await page.locator('summary .pixel-avatar').getAttribute('src'),
        portrait,
      )
    await fits(page)
    return page
  }
  const player = await join('Ada', 'player', true)
  assert.equal(await host.locator('#rules').getByText('Python only').count(), 0)
  await player.getByText('Sell to a goose').waitFor()
  await click(host, 'visibility')
  await host.locator('#rules').getByText('Python only').waitFor()
  await host.click('#full')
  await host.locator('body.tv').waitFor()
  const [, , judge] = await Promise.all([
    join('Bea', 'player'),
    join('Cal', 'player'),
    join('Jo', 'judge'),
  ])
  await judge.getByText(/Awaiting host approval/).waitFor()
  await click(host, 'approve')
  await judge.getByText(/Voting opens/).waitFor()
  console.log('Joined three players and approved a judge')
  await click(host, 'spin')
  await host.locator('.hr-rolling').first().waitFor()
  await host.getByText('0 of 5 voted').waitFor()
  await player.click('[data-choice=keep]')
  await player.locator('[data-choice=keep][aria-pressed=true]').waitFor()
  await judge.click('[data-choice=keep]')
  await host.getByText('2 of 5 voted').waitFor()
  await host.waitForFunction(
    () => document.querySelector('[data-choice=keep] i').style.width === '100%',
  )
  await player.click('[data-choice=reroll]')
  await player.locator('[data-choice=reroll][aria-pressed=true]').waitFor()
  for (const page of [host, player, judge]) {
    await page.waitForFunction(() =>
      ['keep', 'reroll'].every((key) => {
        const row = document.querySelector('[data-choice=' + key + ']')
        return (
          row.querySelector('b').textContent === '1' &&
          row.querySelector('i').style.width === '50%'
        )
      }),
    )
    assert.equal(await page.innerText('#turnout'), '2 of 5 voted')
    await fits(page)
  }
  if (process.env.VOTE_CAPTURE) {
    await host.screenshot({ path: process.env.VOTE_CAPTURE + '-tv.png' })
    await player.screenshot({ path: process.env.VOTE_CAPTURE + '-phone.png' })
  }
  await player.reload()
  await player.locator('[data-choice=reroll][aria-pressed=true]').waitFor()
  console.log(
    'Two distinct voters, changed vote, equal bars, confirmation and reload passed.',
  )
  await player.locator('[name=progress]').waitFor()
  await host.getByText('Kept · 1 keep, 1 reroll · 2 of 5 voted').waitFor()
  await host.locator('#video iframe').waitFor()
  assert.equal(await player.locator('#video iframe').count(), 0)
  const prompt = (await player.innerText('#prompt')).toLowerCase()
  for (const entry of entries) assert.ok(prompt.includes(entry))
  await player.locator('[name=progress]').fill('63')
  await player.fill('[name=note]', 'First paying customer')
  await player.fill('[name=url]', 'https://example.com/demo')
  await player.getByRole('button', { name: 'Share progress' }).click()
  await host.locator('[role=meter][aria-valuenow="63"]').waitFor()
  await host.getByText(/First paying customer/).waitFor()
  assert.equal(
    await host.getByText(/Open demo/).getAttribute('href'),
    'https://example.com/demo',
  )
  await click(host, 'pause')
  await host.locator('[data-do=resume]').waitFor()
  await host.reload()
  await click(host, 'resume')
  console.log(
    'Verified prompt, progress, demo and host recovery. Waiting for natural expiry.',
  )
  await judge.locator('#personal select').first().waitFor({ timeout: 55000 })
  for (const [i, name] of ['Cal', 'Ada', 'Bea'].entries())
    await judge.locator('#personal select').nth(i).selectOption({ label: name })
  await judge.getByRole('button', { name: 'Cast vote' }).click()
  await click(host, 'publish')
  await player.reload()
  for (const page of [host, player, judge]) {
    await page.locator('.podium').waitFor()
    for (const [i, name] of ['Cal', 'Ada', 'Bea'].entries())
      assert.ok((await page.innerText('.place.r' + (i + 1))).includes(name))
    await fits(page)
  }
  assert.deepEqual(errors, [])
  console.log(
    'Passed natural expiry, ranked voting, podium across roles, refresh and mobile width checks.',
  )
} finally {
  await browser.close()
}
