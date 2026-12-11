// Run against an isolated Worker. Each scenario creates a separate room.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const base = process.env.BASE_URL || 'http://localhost:8787'
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
})
const errors = []
async function device(width = 390) {
  const phone = width < 600
  const page = await browser.newPage({
    viewport: { width, height: 850 },
    isMobile: phone,
    hasTouch: phone,
  })
  page.setDefaultTimeout(24000)
  page.on('dialog', (d) => d.accept())
  page.on('pageerror', (e) => errors.push(e.message))
  return page
}
const click = (p, action) => p.click('[data-do="' + action + '"]')
async function host(weighted) {
  const page = await device(1280)
  await page.goto(base)
  await page.selectOption('#mix', 'off')
  await click(page, 'create')
  if (weighted)
    await page.locator('[name=activity]').selectOption('art')
  await page.locator('[name=format]').selectOption('bracket')
  await page.getByLabel('Grace period (seconds)').fill('0')
  if (weighted) {
    await page.locator('.hr-advanced summary').click()
    await page.getByLabel('Weight 1').fill('3')
    await page.getByLabel('Weight 3').fill('0')
  }
  for (let i = 0; i < 2; i++)
    await page.getByRole('button', { name: 'Next >' }).click()
  await page.getByRole('button', { name: 'Create room' }).click()
  await page.waitForURL(/\?room=\d{6}$/)
  return page
}
async function join(h, name, role = 'player') {
  const page = await device()
  await page.goto(h.url().replace('?room=', '?join='))
  await page.fill('[name=nickname]', name)
  await page.check('[name=role][value=' + role + ']')
  await page.click('.px-join [type=submit]')
  await page.locator('#board').waitFor()
  if (role === 'judge') await click(h, 'approve')
  return page
}
async function score(judge, name, marks) {
  const card = judge.locator('.scorecard')
  await card.locator('select').selectOption({ label: name })
  for (const [i, value] of marks.entries())
    await card.locator('[name=m' + i + '][value="' + value + '"]').check()
  await card.getByRole('button', { name: 'Save scores' }).click()
  await card.getByText('Saved · ' + name, { exact: true }).waitFor()
}
async function weightedBracket() {
  const h = await host(true)
  const names = ['Aster', 'Birch', 'Clover']
  const players = await Promise.all(names.map((name) => join(h, name)))
  const judge = await join(h, 'Jay', 'judge')
  await click(h, 'spin')
  await h.locator('#bracket').getByText('Bye', { exact: true }).waitFor()
  const bye = (
    await h.locator('#bracket .current .advanced span').innerText()
  ).replace(/^✓ /, '')
  assert.ok(names.includes(bye))
  const [winner, loser] = names.filter((n) => n !== bye)
  await h.locator('[data-do=finish]').waitFor()
  assert.match(await h.innerText('#prompt'), /Depict/)
  await click(h, 'finish')
  await judge.locator('.scorecard').waitFor()
  assert.deepEqual(
    (await judge.locator('.scorecard option').allTextContents()).sort(),
    [winner, loser].sort(),
  )
  // First criterion outweighs the second. The third is feedback only.
  await score(judge, winner, [5, 1, 1])
  await judge.reload()
  await judge
    .getByText('✓ ' + winner, { exact: true })
    .waitFor({ state: 'attached' })
  assert.equal(await h.locator('[data-do=publish]').count(), 0)
  await score(judge, loser, [3, 5, 5])
  await click(h, 'publish')
  await h.locator('[data-do=advance]').waitFor()
  await h.reload()
  await click(h, 'advance')
  await click(h, 'spin')
  await click(h, 'finish')
  await score(judge, bye, [5, 1, 1])
  await score(judge, winner, [3, 5, 5])
  await click(h, 'publish')
  for (const page of [h, judge, ...players]) {
    await page.locator('.place.r3').waitFor()
    await page.reload()
    for (const [i, name] of [bye, winner, loser].entries()) {
      const row = page.locator('.place.r' + (i + 1))
      assert.ok((await row.innerText()).includes(name))
    }
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    )
  }
  console.log(
    'Art bracket, bye, weighted scoring, advancement and restored podium passed.',
  )
}
async function matchPicks() {
  const h = await host(false)
  await Promise.all(['Red', 'Blue'].map((n) => join(h, n)))
  await click(h, 'spin')
  await click(h, 'finish')
  const ballot = h.locator('.match-ballot')
  await ballot.getByLabel('Blue').check()
  await ballot.getByRole('button', { name: 'Cast vote' }).click()
  await click(h, 'publish')
  assert.match(await h.innerText('.place.r1'), /Blue/)
  assert.match(await h.innerText('.place.r2'), /Red/)
  console.log('Head-to-head host ballot passed.')
}
try {
  await weightedBracket()
  await matchPicks()
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
