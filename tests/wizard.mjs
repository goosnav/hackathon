// Exercise file handling through the same form a host uses, without creating rooms.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { activities, formatPrompt } from '../public/presets.js'

const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
})
try {
  for (const width of [320, 1280]) {
    const page = await browser.newPage({
      viewport: { width, height: 820 },
      isMobile: width < 600,
      hasTouch: width < 600,
    })
    page.setDefaultTimeout(10000)
    await page.goto(process.env.BASE_URL || 'http://localhost:8787')
    await page.click('[data-do=create]')
    const dialog = page.locator('dialog')
    const activity = dialog.locator('[name=activity]')
    const format = dialog.locator('[name=format]')
    const scoring = dialog.locator('.hr-judging select')
    const advanced = dialog.locator('.hr-advanced summary')
    const file = dialog.locator('input[type=file]')
    const download = async () => {
      const received = page.waitForEvent('download')
      await dialog.getByRole('button', { name: 'Save settings file' }).click()
      return JSON.parse(await readFile(await (await received).path(), 'utf8'))
    }
    assert.equal(await activity.inputValue(), 'code')
    assert.equal(await scoring.inputValue(), 'rank')
    await advanced.click()
    for (const kind of Object.keys(activities)) {
      await activity.selectOption(kind)
      const settings = await download()
      assert.equal(settings.kind, kind)
      assert.equal(settings.metrics.length, kind === 'code' ? 0 : 3)
      if (kind !== 'code') {
        const picks = settings.wheels.map((w) => w.items[0])
        const prompt = formatPrompt(settings, picks)
        for (const pick of picks) assert.ok(prompt.includes(pick))
      }
    }
    await activity.selectOption('art')
    await format.selectOption('bracket')
    assert.equal(
      await scoring.locator('option[value=rank]').innerText(),
      'Pick match winners',
    )
    await dialog.getByLabel('Games per matchup').fill('3')
    await dialog.getByLabel('Weight 2').fill('0')
    await dialog.getByRole('button', { name: 'Add criterion' }).click()
    await dialog
      .getByLabel('Criterion 4', { exact: true })
      .fill('Composition depth')
    const settings = await download()
    assert.equal(settings.games, 3)
    assert.equal(settings.metrics[1].weight, 0)
    assert.equal(settings.metrics[3].name, 'Composition depth')
    assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth))
    const load = async (data) =>
      file.setInputFiles({
        name: 'settings.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(data)),
      })
    await load({ ...settings, wheels: [] })
    await dialog.locator('.hr-error').waitFor()
    assert.equal(await activity.inputValue(), 'art')
    await activity.selectOption('code')
    await load(settings)
    await dialog.locator('.hr-advanced:not([open])').waitFor()
    await advanced.click()
    assert.deepEqual(await download(), settings)
    console.log(
      width,
      'activity defaults, bracket controls, validation and file round trip passed.',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
