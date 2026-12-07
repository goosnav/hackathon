// Optional browser smoke. A fresh profile exercises the first download, then
// blocks weight requests to prove a second document can use the local cache.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const url = new URL(process.env.BASE_URL || 'http://localhost:8787')
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
try {
  const context = await browser.newContext()
  let downloads = 0,
    blocked = false
  await context.route('**/*', (route) => {
    const target = new URL(route.request().url())
    if (!['blob:', 'data:'].includes(target.protocol) && target.origin !== url.origin)
      return route.abort()
    if (target.pathname.endsWith('.bin')) {
      downloads++
      if (blocked) return route.abort()
    }
    return route.continue()
  })
  for (const cached of [false, true]) {
    blocked = cached
    const page = await context.newPage()
    await page.goto(url.href)
    const pitch = await page.evaluate(async () => {
      const { interpret } = await import('/interpreter.js')
      return interpret(
        ['a calendar', 'bakers', 'take preorders'],
        ['Product', 'Customer', 'Revenue'],
      )
    })
    assert.match(pitch, /calendar.*bakers.*Take preorders/)
    assert.equal(downloads, 5)
    console.log(cached ? 'Cached' : 'Fresh', pitch)
    await page.close()
  }
} finally {
  await browser.close()
}
