import assert from 'node:assert/strict'
import test from 'node:test'
import { artAtlas, machineArt } from '../public/machine/art.js'
import { chooseSymbol } from '../public/machine-symbols.js'
import { defaultConfig } from '../public/reels.js'
import { creativeLists } from '../public/presets.js'

test('all machine models have a distinct, addressable atlas cell', () => {
  const { rows, columns, cell } = artAtlas
  const positive = (n) => Number.isInteger(n) && n > 0
  assert.ok([rows, columns, cell].every(positive))
  assert.ok(machineArt.length >= 12)
  assert.equal(new Set(machineArt.map((m) => m.id)).size, machineArt.length)
  assert.equal(new Set(machineArt.map((m) => m.index)).size, machineArt.length)
  for (const m of machineArt) {
    assert.ok(m.id && m.name && Array.isArray(m.tags))
    assert.ok(
      Number.isInteger(m.index) && m.index >= 0 && m.index < rows * columns,
    )
  }
})

test('every preset can draw different models and repeat the same selection', () => {
  const wheels = [
    ...defaultConfig.wheels,
    ...Object.entries(creativeLists).map(([label, items]) => ({
      label,
      items,
    })),
    { label: 'My custom constraint', items: ['<1>', 'Ǣ', '🤿', 'N°45', '-'] },
  ]
  for (const { label, items } of wheels) {
    const picks = items.map((word) => chooseSymbol(label, word, 0).id)
    assert.ok(new Set(picks).size > 1, 'No variety for ' + label)
    assert.deepEqual(
      items.map((word) => chooseSymbol(label, word, 0).id),
      picks,
    )
  }
  const used = new Set()
  for (let i = 0; i < 5; i++) {
    const model = chooseSymbol('Product', 'same exact word', 0, used)
    assert.ok(!used.has(model.id))
    used.add(model.id)
  }
})
