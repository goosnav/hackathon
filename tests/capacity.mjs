// Explicit opt-in. Creates one full room and exercises a burst of updates.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { defaultConfig } from '../public/reels.js'
const base = process.env.BASE_URL || 'http://localhost:8787'
async function post(path, data, status = 200) {
  const res = await fetch(base + '/api/' + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(35000),
  })
  const result = await res.json()
  assert.equal(res.status, status, result.error || path)
  return result
}
const host = await post('create', {
  config: { ...defaultConfig, minutes: 5, graceSeconds: 0 },
})
const { code } = host
const act = (user, type, data = {}) =>
  post(code + '/action', { token: user.token, type, ...data })
const clients = []
for (let i = 0; i < 128; i += 16) {
  clients.push(
    ...(await Promise.all(
      Array.from({ length: 16 }, (_, j) =>
        post(code + '/join', {
          role: i + j < 125 ? 'player' : 'judge',
          name: 'Guest ' + (i + j + 1),
        }),
      ),
    )),
  )
}
await post(code + '/join', { role: 'player', name: 'Overflow' }, 409)
const judges = clients.slice(125),
  players = clients.slice(0, 125)
for (const j of judges) await act(host, 'approve', { id: j.id })
const room = await post(code + '/state', { token: host.token })
assert.equal(room.players.length, 125)
assert.equal(room.judges.length, 3)
console.log('125 players, 3 judges, host. Overflow rejected.')
const watching = Promise.all(
  clients.map(({ token }) =>
    post(code + '/state', { token, version: room.version, wait: true }),
  ),
)
await new Promise((r) => setTimeout(r, 1500))
await act(host, 'spin')
assert.ok(
  (await watching).every((s) => ['spinning', 'running'].includes(s.phase)),
)
await new Promise((r) => setTimeout(r, 5100))
await Promise.all(
  players.map((p, i) =>
    act(p, 'update', { progress: i % 101, note: 'Demo ' + i }),
  ),
)
const updated = await post(code + '/state', { token: host.token })
assert.ok(
  players.every(
    (p, i) => updated.players.find((x) => x.id === p.id)?.note === 'Demo ' + i,
  ),
)
console.log('All listeners saw the spin. All 125 updates persisted.')
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  await page.addInitScript(
    ({ code, token }) =>
      localStorage.setItem(
        'hackathon.room.' + code,
        JSON.stringify({ role: 'host', token }),
      ),
    { code, token: host.token },
  )
  await page.goto(base + '/?room=' + code)
  await page.click('#full')
  await page.locator('body.tv').waitFor()
  assert.equal(await page.locator('.progress .person').count(), 16)
  if (process.env.TV_CAPTURE)
    await page.screenshot({ path: process.env.TV_CAPTURE })
  await page
    .getByText('2 / 8', { exact: false })
    .first()
    .waitFor({ timeout: 18000 })
  await page.click('[data-do=prev]')
  await page.click('[data-do=prev]')
  assert.equal(await page.locator('.progress .person').count(), 13)
  await act(host, 'finish')
  await Promise.all(
    judges.map((j) =>
      act(j, 'vote', { ballot: players.slice(0, 3).map((p) => p.id) }),
    ),
  )
  await act(host, 'publish')
  await page.locator('.place.r1').waitFor()
  assert.match(await page.innerText('.place.r1'), /Guest 1\b/)
  console.log('TV pagination and podium passed.')
} finally {
  await browser.close()
}
