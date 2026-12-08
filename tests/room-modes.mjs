// Exercise real DOM controls with independent browser profiles. Isolate failures
// of optional media and model downloads from the room itself.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const base = process.env.BASE_URL || 'http://localhost:8787'
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
async function device() {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  await p.addInitScript(() => {
    window.confirm = () => true
  })
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(22000)
  await p.route('**/inference/**', (r) => r.abort())
  await p.route('https://www.youtube-nocookie.com/**', (r) => r.abort())
  return p
}
const click = (p, t) => p.click('[data-do="' + t + '"]')
async function create(grace = 0, teams = false) {
  const p = await device()
  await p.goto(base)
  await click(p, 'create')
  await p.getByLabel('Round length (minutes)').fill('0.3')
  await p.getByLabel('Grace period (seconds)').fill(String(grace))
  if (teams) {
    assert.ok(await p.getByLabel('Solo', { exact: true }).isChecked())
    assert.ok(await p.getByLabel('After prompt locks').isHidden())
    await p.getByLabel('Random teams').check()
    await p.getByLabel('After prompt locks').check()
  }
  const next = p.getByRole('button', { name: 'Next >' })
  await next.click()
  await next.click()
  for (let i = 1; i <= 3; i++)
    await p.getByLabel('Constraint ' + i).selectOption('Random word')
  await p.getByLabel(/Interpret the prompt/).check()
  await p.getByRole('button', { name: 'Create room' }).click()
  await p.locator('#invite svg').waitFor()
  return p
}
async function join(host, name, role) {
  const p = await device()
  await p.goto(host.url().replace('?room=', '?join='))
  await p.fill('[name=nickname]', name)
  await p.check('input[value=' + role + ']')
  await p.click('.px-join [type=submit]')
  await p.locator('#board').waitFor()
  if (role === 'judge') await host.locator('[data-do=approve]').first().click()
  return p
}
async function write(p, name) {
  await p.fill('.write-in input', name)
  await p.click('.write-in button')
  await p.locator('#board b').filter({ hasText: name }).first().waitFor()
}
async function vote(p, names) {
  for (const [i, name] of names.entries())
    await p
      .locator('[data-ranking] select')
      .nth(i)
      .selectOption({ label: name })
  await p.getByRole('button', { name: 'Cast vote' }).click()
  await p.getByText('Vote recorded.').waitFor()
}
try {
  const teamHost = await create(60, true)
  const teammate = await join(teamHost, 'Ada', 'player')
  await join(teamHost, 'Bea', 'player')
  await click(teamHost, 'spin')
  await teamHost.locator('[data-do=proceed]').waitFor()
  assert.doesNotMatch(await teamHost.innerText('#board'), /Team 1/)
  await click(teamHost, 'proceed')
  const team = 'Team 1 · Ada, Bea'
  await teammate.getByText(team, { exact: true }).waitFor()
  await teammate.reload()
  await teammate.getByText(team, { exact: true }).waitFor()
  await click(teamHost, 'finish')
  await vote(teamHost, [team])
  await click(teamHost, 'publish')
  await teammate.locator('.place.r1').waitFor()
  assert.ok((await teammate.innerText('.place.r1')).includes(team))
  assert.equal(await teammate.locator('.place.r1 img').count(), 2)
  console.log('Team setup, lock, reload, team ballot and podium passed.')
  const host = await create(6)
  const player = await join(host, 'Rae', 'player')
  await click(host, 'spin')
  await player.click('[data-choice=reroll]')
  const first = await player.innerText('#prompt')
  assert.ok(first.length > 10)
  await host.reload()
  await host.waitForFunction(
    (previous) =>
      document.body.dataset.phase === 'review' &&
      document.querySelector('#prompt').textContent !== previous,
    first,
  )
  await click(host, 'proceed')
  await host.locator('#video iframe').waitFor()
  await click(host, 'finish')
  await vote(host, ['Rae'])
  await click(host, 'publish')
  await player.locator('.place.r1').waitFor()
  console.log(
    'Dictionary reroll, refresh, blocked AI and music, and host judging passed.',
  )
  const shared = await create()
  // Force a slow approval. A quick Spin must still reach the server in order.
  await shared.route('**/action', async (route) => {
    if (route.request().postDataJSON().type === 'approve')
      await new Promise((r) => setTimeout(r, 600))
    await route.continue()
  })
  const a = await join(shared, 'Judge A', 'judge'),
    b = await join(shared, 'Judge B', 'judge')
  await click(shared, 'spin')
  await click(shared, 'finish')
  await write(a, 'Pigeon')
  await write(b, 'Waffle')
  await vote(a, ['Waffle', 'Pigeon'])
  await vote(b, ['Waffle', 'Pigeon'])
  await click(shared, 'publish')
  await shared.locator('.place.r1').waitFor()
  assert.match(await shared.innerText('.place.r1'), /Waffle[\s\S]*6 pts/)
  console.log('Two judges shared write-ins and ranked the same list.')
  const solo = await create()
  await click(solo, 'spin')
  await click(solo, 'finish')
  await click(solo, 'publish')
  await solo.locator('#winners').waitFor()
  await click(solo, 'reset')
  await click(solo, 'spin')
  await click(solo, 'finish')
  await write(solo, 'One')
  await write(solo, 'Two')
  await vote(solo, ['Two', 'One'])
  await click(solo, 'publish')
  await solo.locator('.place.r1').waitFor()
  assert.match(await solo.innerText('.place.r1'), /Two/)
  console.log('Solo finish and manual ranking passed.')
  assert.deepEqual(errors, [])
} catch (error) {
  for (const p of browser.contexts().flatMap((c) => c.pages()))
    console.log(p.url(), (await p.locator('body').innerText()).slice(-650))
  throw error
} finally {
  await browser.close()
}
