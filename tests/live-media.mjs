// Requires network access. Exercise real browser inference and YouTube playback.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const base = process.env.BASE_URL || 'http://localhost:8787'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const host = await browser.newPage()
  host.setDefaultTimeout(30000)
  const errors = []
  host.on('pageerror', (e) => errors.push(e.message))
  await host.goto(base)
  await host.click('[data-do=create]')
  await host.getByLabel('Grace period (seconds)').fill('60')
  const next = host.getByRole('button', { name: 'Next >' })
  await next.click()
  await next.click()
  for (const [i, value] of [
    'a calendar',
    'bakers',
    'take preorders',
  ].entries()) {
    await host.getByText('Edit entries').nth(i).click()
    await host.locator('.hr-edit-reel textarea').nth(i).fill(value)
  }
  await host.getByLabel(/Interpret the prompt/).check()
  await host.getByRole('button', { name: 'Create room' }).click()
  await host.getByText('Local model ready').waitFor({ timeout: 160000 })
  const player = await browser.newPage()
  await player.goto(host.url().replace('?room=', '?join='))
  await player.fill('[name=nickname]', 'Demo')
  await player.click('.px-join [type=submit]')
  await host.click('[data-do=spin]')
  await host.click('[data-do=original]', { timeout: 45000, trial: true })
  await player.locator('#prompt small').waitFor()
  console.log('Shared suggestion', await player.innerText('#prompt'))
  assert.equal(await host.locator('#video iframe').count(), 0)
  await host.click('[data-do=original]')
  await player.locator('#prompt small').waitFor({ state: 'detached' })
  await host.click('[data-do=proceed]')
  const frame = host.locator('#video iframe')
  await frame.waitFor()
  const src = new URL(await frame.getAttribute('src'))
  assert.equal(src.searchParams.get('loop'), '1')
  assert.equal(
    new Set([
      src.pathname.split('/').pop(),
      ...src.searchParams.get('playlist').split(','),
    ]).size,
    3,
  )
  const video = host.frameLocator('#video iframe').locator('video').first()
  await video.waitFor({ state: 'attached' })
  await host.waitForTimeout(4000)
  const played = await video.evaluate((v) => ({
    time: v.currentTime,
    paused: v.paused,
    muted: v.muted,
  }))
  console.log('YouTube', played)
  assert.ok(played.time > 0 && !played.paused)
  assert.equal(await player.locator('#video iframe').count(), 0)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
