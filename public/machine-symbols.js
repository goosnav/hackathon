// Decorative symbols are selected locally. Only the room chooses the constraint.
import { artAtlas, machineArt } from './machine/art.js'

const families = {
  product: ['machine', 'object', 'book'],
  customer: ['person', 'creature'],
  revenue: ['prize', 'object', 'art'],
  character: ['person', 'creature'],
  subject: ['person', 'creature', 'object'],
  object: ['object', 'book', 'machine'],
  voice: ['person', 'creature'],
  scene: ['place', 'object'],
  setting: ['place', 'object'],
  treatment: ['art', 'book', 'object'],
  detail: ['art', 'creature', 'object'],
  verse: ['book', 'art'],
  direction: ['person', 'art', 'object'],
  style: ['art', 'object'],
  'sales channel': ['machine', 'object'],
}

// Use a stable hash so a reconnect shows the same artwork without storing it.
export function hash(value) {
  let n = 2166136261
  for (let i = 0; i < value.length; i++)
    n = Math.imul(n ^ value.charCodeAt(i), 16777619)
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b)
  return (n ^ (n >>> 13)) >>> 0
}
const words = (text) => text.toLowerCase().match(/[a-z0-9]+/g) || []
const stems = (text) =>
  words(text)
    .filter(
      (w) =>
        w.length >= 3 &&
        !['the', 'with', 'for', 'and', 'your', 'but', 'one'].includes(w),
    )
    .map((w) => w.replace(/ies$/, 'y').replace(/s$/, ''))
const familyTags = new Set(Object.values(families).flat())
const keys = new Map(
  machineArt.map((m) => [
    m.id,
    new Set(
      stems([m.name, ...m.tags.filter((t) => !familyTags.has(t))].join(' ')),
    ),
  ]),
)
// The idle machine is a curated shop window. Draws use the full catalog.
const lobby = new Map(
  Object.entries({
    product: 'time-sharing-machine',
    customer: 'klerf',
    revenue: 'mystery-box',
    character: 'cowboy',
    scene: 'island',
    direction: 'television',
    object: 'coffee',
    voice: 'gooby',
    verse: 'zine',
    subject: 'antler-crawler',
    treatment: 'book-two',
    detail: 'lantern',
    twist: 'dream-catcher',
    setting: 'observatory',
    'wild card': 'booster-pack',
    'random word': 'librarian',
  }),
)
const byLabel = new Map()
function pool(label) {
  const key = label.toLowerCase()
  if (!Object.hasOwn(families, key)) return machineArt
  const family = families[key]
  if (!byLabel.has(key)) {
    const themed = machineArt.filter((m) =>
      m.tags.some((t) => family.includes(t)),
    )
    byLabel.set(key, themed.length >= 6 ? themed : machineArt)
  }
  return byLabel.get(key)
}

export function chooseSymbol(label, value, column, excluded = new Set()) {
  if (!value) {
    const id = lobby.get(label.toLowerCase())
    const featured = !excluded.has(id) && machineArt.find((m) => m.id === id)
    if (featured) return featured
  }
  const wanted = stems(value || '')
  const candidates = machineArt.filter((m) => !excluded.has(m.id))
  const matches = candidates.filter((m) =>
    wanted.some((k) => keys.get(m.id).has(k)),
  )
  let options = matches.length
    ? matches
    : pool(label).filter((m) => !excluded.has(m.id))
  if (!options.length) options = candidates.length ? candidates : machineArt
  return options[
    hash(label + '|' + (value || 'lobby') + '|' + column) % options.length
  ]
}

// A blocked image can only affect decoration. Keep the draw and animation usable.
let artProbe
export function symbolNode(model) {
  if (!artProbe) {
    artProbe = new Image()
    artProbe.onerror = () =>
      document.documentElement.classList.add('no-machine-art')
    artProbe.src = artAtlas.url
  }
  const node = document.createElement('span')
  node.className = 'hr-model'
  node.setAttribute('aria-hidden', 'true')
  node.dataset.model = model.id
  const { url, columns, rows } = artAtlas
  const i = model.index
  node.style.backgroundImage = 'url("' + url + '")'
  node.style.backgroundSize = columns * 100 + '% ' + rows * 100 + '%'
  node.style.backgroundPosition =
    ((i % columns) * 100) / Math.max(1, columns - 1) +
    '% ' +
    (Math.floor(i / columns) * 100) / Math.max(1, rows - 1) +
    '%'
  return node
}
