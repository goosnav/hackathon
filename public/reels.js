import { config as validate } from './config.js'
import { activities, creativeLists } from './presets.js'
import { competitionOptions } from './setup-options.js'

// The first three lists read as “Build [product] for [customer]. [Revenue].”
const lists = {
  Product: [
    'a tiny marketplace',
    'a browser game',
    'a one-button app',
    'a printable kit',
    'a brutally honest calculator',
    'a premium newsletter',
    'a booking service',
    'a personal assistant',
    'a recommendation engine',
    'a digital vending machine',
    'a pocket-sized course',
    'a leaderboard',
    'a gift generator',
    'a browser extension',
    'a members-only club',
    'a surprisingly useful spreadsheet',
    'a daily challenge',
    'a custom report',
    'a very opinionated directory',
    'a reminder service',
    'a payphone for the internet',
    'a price tracker',
    'a printable board game',
    'a menu planner',
    'a personal archive',
    'a group decision tool',
    'an invoice chaser',
    'a screen saver',
    'an interactive map',
    'a digital tip jar',
    'a multiplayer quiz',
    'a rental service',
    'a loyalty card',
    'a deadline alarm',
    'a gift registry',
    'a comparison site',
    'a recurring delivery box',
    'a tiny operating system',
    'a proofreader',
    'a karaoke machine',
    'a waiting list',
    'a swap meet',
    'a virtual pet',
    'a negotiation coach',
    'a themed calendar',
    'a coupon dispenser',
    'a scavenger hunt',
    'a scheduling tool',
    'a pocket translator',
    'a neighborhood hotline',
    'a guidebook',
    'a simulator',
    'a vending cart',
    'an audio tour',
    'a custom sticker shop',
    'a searchable archive',
    'a lost-and-found desk',
    'a party invitation service',
    'a tiny arcade',
    'a virtual museum',
    'an anonymous suggestion box',
    'a daily puzzle',
    'a resale price estimator',
    'a photo booth',
    'a private radio station',
    'a raffle-free rewards club',
    'a trading card generator',
    'a packing assistant',
    'a repair guide',
    'a personalized comic',
    'a custom keyboard',
    'a tool lending library',
    'a pocket accountant',
    'a bedtime storyteller',
    'a digital time capsule',
    'a tiny job board',
    'a customer support desk',
    'an automated postcard service',
    'a speed-reading tutor',
    'a mock interview service',
  ],
  Customer: [
    'first-time landlords',
    'cat owners with disposable income',
    'wedding DJs',
    'people who hate meetings',
    'food truck owners',
    'competitive grandparents',
    'indie cartoonists',
    'forgetful freelancers',
    'long-distance couples',
    'people with too many hobbies',
    'dog walkers',
    'tiny museums',
    'garage bands',
    'night owls',
    'thrift store flippers',
    'overworked teachers',
    'farmers market vendors',
    'nervous first dates',
    'board game collectors',
    'people who keep buying plants',
    'commuters on ferries',
    'people planning a surprise party',
    'retired magicians',
    'independent bookstores',
    'busy parents of twins',
    'town criers',
    'collectors of obsolete gadgets',
    'hotel night managers',
    'small-town mayors',
    'farmers with poor reception',
    'community theater directors',
    'roller derby teams',
    'new roommates',
    'people who forget names',
    'mobile barbers',
    'roadside attractions',
    'birdwatchers',
    'people moving tomorrow',
    'amateur astronomers',
    'solo founders',
    'escape room owners',
    'birthday clowns',
    'craft fair regulars',
    'school librarians',
    'frequent wedding guests',
    'window washers',
    'summer camp counselors',
    'first-time podcasters',
    'people with 400 open tabs',
    'home bakers',
    'family reunion planners',
    'traveling salespeople',
    'tour guides on rainy days',
    'newly promoted managers',
    'people learning to drive',
    'substitute teachers',
    'community gardeners',
    'cosplayers on a budget',
    'choir conductors',
    'touring comedians',
    'chess clubs',
    'independent cinemas',
    'tea enthusiasts',
    'sleepy shift workers',
    'people who name their cars',
    'tired conference organizers',
    'former child prodigies',
    'weekend campers',
    'office snack coordinators',
    'children of tech support callers',
    'exhausted event photographers',
    'soup enthusiasts',
    'people who always arrive early',
    'small business owners on vacation',
    'owners of very long dogs',
    'street performers',
    'print shop owners',
    'fans of obscure sports',
    'people with identical twins as coworkers',
    'people who refuse to install another app',
  ],
  Revenue: [
    'charge $5 a month',
    'take a cut of each sale',
    'sell a $29 lifetime pass',
    'sell a premium upgrade',
    'find a local sponsor',
    'charge per use',
    'sell a gift edition',
    'offer a paid rush option',
    'sell a team license',
    'charge for personalization',
    'take preorders',
    'sell a starter bundle',
    'offer a pay-what-you-want price',
    'sell a $99 concierge version',
    'make the first use free and charge for the second',
    'sell a printable edition',
    'charge $1 per export',
    'sell a family plan',
    'sell credits in packs of ten',
    'license it to a local shop',
    'sell a one-day pass',
    'take a booking fee',
    'sell a white-label edition',
    'offer paid setup',
    'sell a physical souvenir',
    'offer a premium support line',
    'sell a founding membership',
    'charge for extra storage',
    'sell seasonal editions',
    'license it to schools',
    'sell a single $500 package',
    'offer a paid group session',
    'sell early access',
    'charge businesses per location',
    'sell an annual plan',
    'take a referral fee',
    'charge for bulk orders',
    'sell a sponsor spot on every receipt',
    'offer a paid audit',
    'bundle it with a workshop',
    'sell themed expansion packs',
    'charge for private groups',
    'sell a printable certificate',
    'charge to remove branding',
    'sell a limited run of 25',
    'charge for same-day delivery',
    'offer a premium human review',
    'charge a flat fee per event',
    'sell branded merchandise',
    'charge per successful match',
    'sell a monthly report',
    'sell gift cards',
    'sell a commercial license',
    'charge a deposit on reservations',
    'offer paid training',
    'sell a deluxe offline edition',
    'charge a fee for priority placement',
    'sell a party pack',
    'sell custom templates',
    'charge per seat',
    'offer a paid migration service',
    'sell a weekend rental',
    'charge for personalized reminders',
    'sell an illustrated manual',
    'sell a tasting-size trial',
    'sell a couples plan',
    'charge per completed task',
    'offer three price tiers',
    'sell access by the hour',
    'charge for a custom domain',
    'sell a mystery upgrade',
    'sell a verified business listing',
    'take a setup fee and a small monthly fee',
    'charge exactly $3.14',
    'sell a lifetime pass to the first ten buyers',
    'offer a paid concierge hotline',
    'sell a physical backup',
    'sell a sponsor-funded free edition',
    'sell a personalized welcome kit',
    'charge extra for gift wrapping',
  ],
  'Random word': [],
  Setting: [
    'a midnight diner',
    'a crowded train',
    'a library basement',
    'a rooftop garden',
    'a hotel lobby',
    'a flea market',
    'a school reunion',
    'a mountain cabin',
    'a tiny studio apartment',
    'a seaside arcade',
    'a repair shop',
    'a museum gift shop',
    'a laundromat',
    'a farmers market',
    'a county fair',
    'an airport gate',
    'a neighborhood bakery',
    'a campground',
    'a backstage dressing room',
    'a rainy bus stop',
    'an office kitchen',
    'a food court',
    'a town hall',
    'a convention center',
    'a bowling alley',
    'a ferry terminal',
    'a summer festival',
    'a wedding reception',
    'a busy print shop',
    'a community pool',
    'an antique mall',
    'a comic book store',
    'an ice cream truck',
    'a shared workshop',
    'a rooftop cinema',
    'a student dorm',
    'a public park',
    'a coffee roastery',
    'a garage sale',
    'a planetarium',
  ],
  'Wild card': [
    'a talking invoice',
    'a suspicious pigeon',
    'a countdown to lunch',
    'a time traveler',
    'an overly honest mascot',
    'a treasure map',
    'a secret handshake',
    'a cursed coupon',
    'an unreliable narrator',
    'a fake stock market',
    'an invisible employee',
    'a tiny parade',
    'a grumpy wizard',
    'a dramatic weather forecast',
    'a rubber stamp',
    'a souvenir spoon',
    'an apology generator',
    'a very long receipt',
    'a dancing loading bar',
    'a doorbell',
    'a mystery envelope',
    'a cardboard crown',
    'a motivational potato',
    'a polite ghost',
    'a ceremonial gong',
    'a miniature mayor',
    'a lost sock',
    'a lucky number',
    'a chatty receipt printer',
    'a digital pet rock',
    'an unnecessary fanfare',
    'a conspiracy board',
    'a fax from the future',
    'a glamorous spreadsheet',
    'a fake mustache',
    'a brass plaque',
    'a fortune cookie',
    'a tiny courtroom',
    'a goose with a clipboard',
    'a red velvet rope',
  ],
  'Sales channel': [
    'a QR code on a receipt',
    'a neighborhood newsletter',
    'a booth at a trade fair',
    'a referral from a friend',
    'a free sample in a shop',
    'a live demo at lunch',
    'a postcard campaign',
    'a browser extension store',
    'a community noticeboard',
    'a farmers market stall',
    'a podcast sponsor slot',
    'a school fundraiser',
    'a local sports club',
    'a museum gift counter',
    'a hotel welcome packet',
    'a workplace group chat',
    'a street performance',
    'a printed catalog',
    'a public leaderboard',
    'a weekly email',
    'a pop-up shop',
    'an interactive business card',
    'a free online calculator',
    'a scavenger hunt',
    'an open workshop',
    'a coworking space',
    'a neighborhood walking tour',
    'a loyalty program',
    'a conference giveaway',
    'a library event',
    'a local radio show',
    'a classified ad',
    'a tiny zine',
    'a group discount',
    'a demo on a projector',
    'a delivery box insert',
    'a partner storefront',
    'a tutorial video',
    'a trade association',
    'a shareable result card',
  ],
  Style: [
    'a Windows XP utility',
    'an illustrated field guide',
    'a silent movie',
    'a sports broadcast',
    'a handwritten menu',
    'a train timetable',
    'a detective notebook',
    'a 1990s arcade',
    'a pocket calculator',
    'a luxury catalog',
    'a supermarket circular',
    'a comic strip',
    'a pirate radio show',
    'a village newspaper',
    'a museum exhibit',
    'an instruction manual',
    'a cooking show',
    'a vintage travel poster',
    'a weather report',
    'a school yearbook',
    'a game show',
    'a hotel concierge desk',
    'a medieval manuscript',
    'a sticker album',
    'a mail-order catalog',
    'a public access TV show',
    'a big red telephone',
    'a karaoke screen',
    'a tiny newspaper ad',
    'a wall of sticky notes',
    'a paper fortune teller',
    'a nature documentary',
    'a school science fair',
    'a black-and-white terminal',
    'a crossword puzzle',
    'a diner jukebox',
    'a pack of trading cards',
    'a dusty filing cabinet',
    'a toy vending machine',
    'a handwritten postcard',
  ],
  Constraint: [
    'works offline',
    'fits on a postcard',
    'uses only one button',
    'has a mascot',
    'works without an account',
    'prints a souvenir',
    'costs less than a sandwich',
    'can be gifted',
    'takes ten seconds to explain',
    'makes a satisfying noise',
    'uses no text on its main screen',
    'works on a shared phone',
    'can be operated with one thumb',
    'works in grayscale',
    'runs without a database',
    'has a printable receipt',
    'has a secret mode',
    'uses a physical object',
    'has a dramatic reveal',
    'uses only two colors',
    'can be played by mail',
    'works with the keyboard alone',
    'makes a useful sound',
    'works on a slow connection',
    'has no settings',
    'has an undo button for everything',
    'works in a crowded room',
    'requires two strangers to cooperate',
    'gets better when shared',
    'fits on a watch screen',
    'works without scrolling',
    'uses no notifications',
    'finishes in exactly one minute',
    'includes a handwritten element',
    'can be sold at a flea market',
    'uses the weather',
    'includes a map',
    'has a daily limit',
    'includes a fictional employee',
    'rewards taking a break',
    'works over email',
    'can be explained with a drawing',
    'requires no tutorial',
    'has a coupon hidden inside',
    'uses a timer',
    'works on paper first',
    'uses only public data',
    'lets users take all their data home',
    'contains a tiny game',
    'can be used in silence',
    'works without a keyboard',
    'includes an absurd guarantee',
    'lets two people trade places',
    'includes a physical keepsake',
    'works for a group of exactly three',
    'contains a joke on every receipt',
    'teaches one useful fact',
    'has a button that changes its mind',
    'must survive a browser refresh',
    'gets cheaper when friends join',
  ],
  Problem: [
    'missed appointments',
    'awkward introductions',
    'too much paperwork',
    'wasted food',
    'forgotten birthdays',
    'empty seats',
    'last-minute gifts',
    'unpaid invoices',
    'lonely lunch breaks',
    'lost tools',
    'decision fatigue',
    'unused subscriptions',
    'forgotten passwords',
    'cold coffee',
    'unused gift cards',
    'a pile of mystery cables',
    'leftover party supplies',
    'slow customer replies',
    'too many group chats',
    'unclaimed packages',
    'unclear prices',
    'duplicate purchases',
    'queue cutting',
    'unreliable opening hours',
    'uneven chores',
    'idle equipment',
    'empty calendar slots',
    'stale menus',
    'parking confusion',
    'last-minute cancellations',
    'too many photos',
    'awkward networking',
    'boring waiting rooms',
    'conflicting schedules',
    'lost receipts',
    'unread manuals',
    'wrong sizes',
    'overspending on hobbies',
    'unused meeting rooms',
    'lonely pets',
    'moving boxes with no labels',
    'damaged rental gear',
    'bad directions',
    'group dinner bills',
    'stale mailing lists',
    'forgotten names',
    'unwanted gifts',
    'underpriced freelance work',
    'loud neighbors',
    'confusing event schedules',
    'dead batteries',
    'travel boredom',
    'unanswered invitations',
    'too many loyalty cards',
    'poor handovers',
    'forgotten leftovers',
    'unfinished projects',
    'lost umbrellas',
    'decision paralysis at lunch',
    'noisy group calls',
    'overbooked weekends',
    'empty shop windows',
  ],
}

// Decorative samples only. The Worker draws from the complete dictionary.
const previewWords = [
  'pickle',
  'velvet',
  'receipt',
  'thunder',
  'goose',
  'fax',
  'mushroom',
  'spoon',
  'moon',
  'laundry',
  'pirate',
  'bubble',
  'tunnel',
  'accordion',
  'lighthouse',
  'sardine',
  'pigeon',
  'rubber',
  'haunted',
  'waffle',
  'pocket',
  'glitter',
  'socks',
  'elevator',
  'cactus',
  'magnet',
  'midnight',
  'gravy',
  'volcano',
  'trophy',
]

Object.assign(lists, creativeLists)

export const defaultConfig = {
  kind: 'code',
  format: 'regular',
  rounds: 1,
  games: 1,
  mixed: false,
  shuffleTeams: false,
  metrics: [],
  teams: 'solo',
  graceSeconds: 20,
  interpret: false,
  minutes: 60,
  rules: ['Show a working demo', 'Name your price'],
  showRules: true,
  wheels: ['Product', 'Customer', 'Revenue'].map((label) => ({
    label,
    items: [...lists[label]],
  })),
}

// Original sprites. Each row is one scanline. Keep the silhouette sharp at projector size.
const palette = {
  k: '#18203a',
  w: '#fff',
  l: '#e8ebf4',
  s: '#acb3cc',
  d: '#666985',
  b: '#2474eb',
  B: '#163ea4',
  c: '#71e8ff',
  C: '#0ab2ef',
  g: '#6fe52a',
  y: '#ffca24',
  Y: '#fff582',
  o: '#f88a16',
  O: '#b94c13',
  p: '#ff9895',
  r: '#df3031',
  R: '#8c1934',
  t: '#ffe4b0',
  e: '#70420d',
  G: '#198238',
}
const art = [
  [
    '...kkkkkkkkkkkkkkkkkk',
    '..kwwwwwwwwwwwwwwwwwsk',
    '..kwlllllllllllllllssdk',
    '..kwlkkkkkkkkkkkkklssdk',
    '..kwkBBBBBBBBBBBBBksddk',
    '..kwkBccccCCCCCCCbksddk',
    '..kwkBcccCCCCCCCCbksddk',
    '..kwkBccCkkCCCkkCbksddk',
    '..kwkBcCCkkCCCkkCbksddk',
    '..kwkBCCCCCCCCCCCbksddk',
    '..kwkBCCkCCCCCCCkbksddk',
    '..kwkBCCCkkkkkkkCbksddk',
    '..kwkBbbbbbbbbbbbbksddk',
    '..kwlkkkkkkkkkkkkklssdk',
    '..kwlllllllllllgkllssdk',
    '..kssssssssssssssssddk',
    '...kkkkkkkkkkkkkkkkkk',
    '.......kllllllsdk',
    '....kkkkkkkkkkkkkkkkk',
    '...kwwwwwwwwwwwwwwssk',
    '..kwdkdkdkdkdkdkdsdk',
    '.kwdkdkdkdkdkdkdssdk',
    'kwsslllllllllssssdkk',
    'kkkkkkkkkkkkkkkkkk',
  ],
  [
    '...kk.............kk',
    '...kyk...........kyk',
    '...kyyk.........kyok',
    '...kypyk.kkkkk.kyook',
    '...kyppkyyoyoykypook',
    '...kyyyyyyoyoyyyyook',
    '..kyyyyyyyyyyyyyyyook',
    '..kyyyyyyyyyyyyyyyook',
    '..kyykkkyyyyyykkkyook',
    '..kyykwkyyyyyykwkyook',
    'k.ktykkkyytttykkkyotk.k',
    '.kktppptttkkktttppptkk',
    '..kttttttttkttttttttk',
    'kkkttttttkkkkkttttttkkk',
    '...ktttttttttttttttk',
    '..k.kktttttttttttkk.k',
    '....kBkkkkkkkkkkkBbk',
    '...kbBBkwkrrrkwkBBbbk',
    '..kbbBbbkwkRkwkbbBbbBk',
    '..kbkBbbBkrRrkBbbBbkBk',
    '..kbkbBbbkrRrkbbBbbkBk',
    '..kBkbBbbkrrRkbbBbbkBk',
    '..kkkkkkkkkkkkkkkkkkkk',
  ],
  [
    '........kkk...kkk',
    '.....kkkyyykkkyyok',
    '.....kYyyyyyyyyook',
    '......kYyoyoyyook',
    '.......koyoyoyok',
    '.......kkkkkkkkk',
    '......kgggggggGGk',
    '......kkkkkkkkkkk',
    '.....kYYyyyyyyyook',
    '....kYYyyyyeyyyyook',
    '...kYYyyyyeeeyyyyook',
    '..kYYyyyyeeeeeyyyyook',
    '..kYyyyyeyeyyyyyyyook',
    '.kYYyyyyeyeyyyyyyyyook',
    '.kYyyyyyyeeeeyyyyyyook',
    '.kYyyyyyyyeyeeyyyyyook',
    '.kYyyyyyyyyeyeyyyyooOk',
    '.kyyyyyyeeeeeyyyyyooOk',
    '.koyyyyyyeeeeyyyyoooOk',
    '..koyyyyyyyeyyyooooOk',
    '.koyyyyyyyyyyooooooOOk',
    '.kyooooooooooooOOOOOOk',
    '..kkkkkkkkkkkkkkkkkkk',
  ],
  // Clapperboard, manuscript and idea bulb for the creative activities.
  [
    '...................kkk',
    '...............kkkkwwk',
    '...........kkkkwwkkwwk',
    '.......kkkkwwkkwwkkk',
    '...kkkkwwkkwwkkk',
    '.kkwwkkwwkkk',
    '.kwwwkkk',
    '.kkkkkkkkkkkkkkkkkkkkk',
    '.kkwwkkkwwkkkwwkkkwwkk',
    '.kwwkkkwwkkkwwkkkwwkkk',
    '.kkkkkkkkkkkkkkkkkkkkk',
    '.kdddddddddddddddddddk',
    '.kdwwwwwwwwwwwwwwwwwdk',
    '.kdddddddddddddddddddk',
    '.kdwwwwwwwwwwwwwwwwwdk',
    '.kdddddddddddddddddddk',
    '.kdddddddddddddddddddk',
    '.kdwwwwdwwwwdwwwwwwwdk',
    '.kdddddddddddddddddddk',
    '.kkkkkkkkkkkkkkkkkkkkk',
  ],
  [
    '....kkkkkkkkkkkk',
    '....kwwwwwwwwwwkk',
    '....kwwwwwwwwwwksk',
    '....kwwwwwwwwwwkssk',
    '....kwwwwwwwwwwkkkkk',
    '....kwwwwwwwwwwwwwwk',
    '....kwwBBBBBBBBwwwwk',
    '....kwwwwwwwwwwwwwwk',
    '....kwwddddddddddwwk',
    '....kwwwwwwwwwwwwwwk',
    '....kwwddddddddwwwwk',
    '....kwwwwwwwwwwwwwwk',
    '....kwwddddddddddwwk',
    '....kwwwwwwwwwwwwwwk',
    '....kwwddddddwwwwwwk',
    '....kwwwwwwwwwwwwwwk',
    '....kwwwwwwwwwwwwwwk',
    '....kwwwwwwwwwwwwwwk',
    '....kwwwwwwwwwwwwwwk',
    '....kllllllllllllllk',
    '....kkkkkkkkkkkkkkkk',
  ],
  [
    '...........oo',
    '...........oo',
    '...oo.............oo',
    '....oo....kkkk...oo',
    '........kkYYYYkk',
    '.......kYwwwYYYyk',
    '......kYwwYYYYYyyk',
    '......kYwYYYYYYyyk',
    '..oo..kYYYYYYYYyok..oo',
    '......kYYYkYYkYyok',
    '......kyYYkYYkyyok',
    '.......kyYkYYkyok',
    '.......koykYYkyok',
    '........kokyykok',
    '....oo..kokyykok..oo',
    '...oo....kkkkkk....oo',
    '.........kllsdk',
    '.........ksssdk',
    '.........kllsdk',
    '.........kkkkkk',
    '..........kddk',
    '...........kk',
  ],
]
const sprites = art.map((rows) => {
  const paths = {}
  rows.forEach((row, y) =>
    [...row].forEach((color, x) => {
      if (color === '.') return
      paths[color] = (paths[color] || '') + 'M' + x + ' ' + y + 'h1v1h-1z'
    }),
  )
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" shape-rendering="crispEdges">' +
    Object.entries(paths)
      .map(
        ([color, d]) => '<path fill="' + palette[color] + '" d="' + d + '"/>',
      )
      .join('') +
    '</svg>'
  return 'data:image/svg+xml,' + encodeURIComponent(svg)
})

function element(tag, cls, text) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text != null) node.textContent = text
  return node
}

const creativeIcons = {
  script: [sprites[1], sprites[3], sprites[4]],
  poetry: [sprites[4], sprites[1], sprites[5]],
  story: [sprites[1], sprites[4], sprites[5]],
  art: ['/gsnv-paint-icon.svg', sprites[4], sprites[5]],
  custom: ['/gsnv-explorer-globe.svg', sprites[4], sprites[5]],
}

function face(iconUrl, text) {
  const card = element('div', 'hr-face')
  const icon = element('img')
  icon.src = iconUrl
  icon.alt = ''
  card.append(icon, element('strong', text ? '' : 'hr-mystery', text || '???'))
  return card
}

const rendered = new WeakMap()
export function renderReels(container, state) {
  const { config, picks, phase, start, now } = state
  const spinning = phase === 'spinning'
  const key = JSON.stringify([
    config.kind,
    config.wheels,
    picks,
    spinning,
    start,
  ])
  const old = rendered.get(container)
  if (old?.key === key && old.board.parentNode === container) return
  const board = element('div', 'hr-board')
  rendered.set(container, { key, board })
  container.replaceChildren(board)
  config.wheels.forEach(({ label, items }, i) => {
    const column = element('div', 'hr-column')
    const heading = element('div', 'hr-label', label)
    const viewport = element('div', 'hr-viewport')
    const result = picks?.[i]
    const icon = creativeIcons[config.kind]?.[i] || sprites[i]
    const finalFace = face(icon, result)
    viewport.append(finalFace)
    column.append(heading, viewport)
    board.append(column)
    const duration = [2600, 3800, 5000][i]
    const elapsed = Math.max(0, now - (start - 5000))
    if (!spinning || elapsed >= duration) return
    // Keep the winning face in flow so even long custom text fits when the reel stops.
    finalFace.style.visibility = 'hidden'
    const strip = element('div', 'hr-strip')
    strip.setAttribute('aria-hidden', 'true')
    strip.append(face(icon))
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const steps = reduced ? 0 : 15 + i * 7
    const display = items.length ? items : previewWords
    const offset = Math.floor(Math.random() * display.length)
    for (let j = 0; j < steps; j++)
      strip.append(face(icon, display[(offset + j) % display.length]))
    strip.append(face(icon, result))
    viewport.append(strip)
    column.classList.add('hr-rolling')
    const frames = reduced
      ? [{ opacity: 1 }, { opacity: 1 }]
      : [
          { transform: 'translateY(0)', easing: 'cubic-bezier(.23,.06,.35,1)' },
          {
            transform: 'translateY(-' + ((steps + 1) * 100 + 4) + '%)',
            offset: 0.97,
          },
          { transform: 'translateY(-' + (steps + 1) * 100 + '%)' },
        ]
    const animation = strip.animate(frames, { duration, fill: 'forwards' })
    animation.onfinish = () => {
      strip.remove()
      finalFace.style.visibility = ''
      column.classList.remove('hr-rolling')
    }
    animation.currentTime = elapsed
  })
}

function field(parent, title, control) {
  const label = element('label', '', title)
  label.append(control)
  parent.append(label)
  return control
}

const lines = (value) =>
  value
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)

function choice(parent, title, options, selected) {
  const select = field(parent, title, element('select'))
  for (const option of options) select.add(new Option(option, option))
  if (selected) select.value = selected
  return select
}

function check(parent, title, checked) {
  const input = field(parent, title, element('input'))
  input.type = 'checkbox'
  input.checked = checked
  input.parentElement.className = 'hr-check'
  input.parentElement.prepend(input)
  return input
}

function rulesEditor(page, config) {
  const rules = config.rules ?? defaultConfig.rules
  const creative = config.kind && config.kind !== 'code'
  const assistants = creative
    ? ['No AI', 'AI allowed']
    : ['Only free AI coding assistants', 'No AI coding assistants']
  const languages = creative
    ? []
    : ['Python only', 'Assembly only', 'JavaScript only', 'C only', 'Rust only']
  const optional = creative
    ? [
        ...activities[config.kind].rules,
        'Start from scratch',
        'Include all three constraints',
        'Use one prop',
        'No spoken words',
        'Present in under two minutes',
      ]
    : [
        ...defaultConfig.rules,
        'Use object-oriented programming',
        'Start from scratch',
      ]
  const known = new Set([...assistants, ...languages, ...optional])
  const pair = element('div', 'hr-pair')
  page.append(pair)
  const ai = choice(
    pair,
    'AI assistants',
    ['Any', ...assistants],
    assistants.find((r) => rules.includes(r)),
  )
  const language = choice(
    pair,
    'Language',
    ['Any', ...languages],
    languages.find((r) => rules.includes(r)),
  )
  language.parentElement.hidden = creative
  const toggles = element('div', 'hr-toggles')
  page.append(toggles)
  const checks = optional.map((rule) =>
    check(toggles, rule, rules.includes(rule)),
  )
  const other = field(page, 'Other rules (one per line)', element('textarea'))
  other.rows = 2
  other.value = rules.filter((r) => !known.has(r)).join('\n')
  const show = check(page, 'Show rules on TV', config.showRules ?? true)
  page.addEventListener('input', () => other.setCustomValidity(''))
  return () => {
    const selected = [ai.value, language.value].filter((r) => r !== 'Any')
    const custom = lines(other.value)
    const rules = [
      ...new Set([
        ...selected,
        ...optional.filter((_, i) => checks[i].checked),
        ...custom,
      ]),
    ]
    const conflicts = [assistants, languages].some(
      (group) => group.filter((r) => rules.includes(r)).length > 1,
    )
    other.setCustomValidity(
      conflicts
        ? 'Choose one assistant policy and one language.'
        : rules.length > 16
          ? 'Choose up to 16 rules.'
          : rules.some((rule) => rule.length > 120)
            ? 'Keep each rule to 120 characters or fewer.'
            : '',
    )
    return { rules, showRules: show.checked }
  }
}

function reelEditor(page, wheel, i) {
  const group = element('div', 'hr-edit-reel')
  page.append(group)
  const drafts = new Map([
    ['Custom', { label: wheel.label, entries: wheel.items.join('\n') }],
  ])
  for (const key of Object.keys(lists))
    drafts.set(key, { label: key, entries: lists[key].join('\n') })
  const preset = choice(
    group,
    'Constraint ' + (i + 1),
    drafts.keys(),
    lists[wheel.label]?.join?.('\n') === wheel.items.join('\n')
      ? wheel.label
      : 'Custom',
  )
  if (
    wheel.source === 'dictionary' ||
    (wheel.label === 'Random word' &&
      wheel.items.join('\n') === previewWords.join('\n'))
  )
    preset.value = 'Random word'
  // Recognize only exact original presets. Keep their old contents under Custom.
  const originalSize = {
    Product: 20,
    Customer: 20,
    Revenue: 15,
    Constraint: 10,
    Problem: 11,
  }[wheel.label]
  if (
    Number.isInteger(originalSize) &&
    wheel.items.join('\n') ===
      lists[wheel.label].slice(0, originalSize).join('\n')
  )
    preset.value = wheel.label
  const dictionaryNote = element(
    'small',
    '',
    'Draw from 274,137 English words, including rare and potentially offensive terms.',
  )
  group.append(dictionaryNote)
  const details = element('details')
  const summary = element('summary', '', 'Edit entries')
  details.append(summary)
  group.append(details)
  const label = field(details, 'Constraint name', element('input'))
  const entries = field(details, 'One entry per line', element('textarea'))
  Object.assign(label, { maxLength: 32, required: true, value: wheel.label })
  Object.assign(entries, {
    rows: 5,
    required: true,
    value: drafts.get(preset.value).entries,
  })
  function clearError() {
    label.setCustomValidity('')
    entries.setCustomValidity('')
  }
  function displaySource() {
    const dictionary = preset.value === 'Random word'
    details.hidden = dictionary
    label.disabled = entries.disabled = dictionary
    dictionaryNote.hidden = !dictionary
  }
  displaySource()
  preset.onchange = () => {
    displaySource()
    const draft = drafts.get(preset.value)
    label.value = draft.label
    entries.value = draft.entries
    entries.scrollTop = 0
    details.open = preset.value === 'Custom'
    clearError()
  }
  label.oninput = entries.oninput = () => {
    preset.value = 'Custom'
    drafts.set('Custom', { label: label.value, entries: entries.value })
    clearError()
  }
  return () => {
    if (preset.value === 'Random word')
      return { label: 'Random word', source: 'dictionary', items: [] }
    const items = lines(entries.value)
    label.setCustomValidity(label.value.trim() ? '' : 'Name this constraint.')
    entries.setCustomValidity(
      !items.length || items.length > 100
        ? 'Enter 1 to 100 lines.'
        : items.some((s) => s.length > 100)
          ? 'Keep each entry to 100 characters or fewer.'
          : '',
    )
    if (!label.validity.valid || !entries.validity.valid) details.open = true
    return { label: label.value.trim(), items }
  }
}

export function configEditor(
  container,
  config,
  save,
  cancel,
  finishLabel = 'Save settings',
) {
  const form = element('form', 'hr-editor')
  // Validate only the visible step. Open any invalid reel before focusing its field.
  form.noValidate = true
  const rail = element('div', 'hr-rail')
  const guide = element('img')
  guide.src = matchMedia('(prefers-reduced-motion: reduce)').matches
    ? '/guide-still.webp'
    : '/guide.webp'
  guide.alt = ''
  const steps = element('ol')
  rail.append(guide, steps)
  const content = element('div', 'hr-content')
  const pages = ['Round', 'Rules', 'Constraints'].map((name, i) => {
    steps.append(element('li', '', name))
    const page = element('div', 'hr-page')
    const heading = element(
      'h2',
      '',
      ['Round settings', 'Choose the rules', 'Choose three constraints'][i],
    )
    heading.tabIndex = -1
    page.append(heading)
    content.append(page)
    return page
  })
  const error = element('p', 'hr-error')
  error.setAttribute('role', 'alert')
  content.append(error)
  const options = competitionOptions(
    pages[0],
    content,
    config,
    switchActivity,
    (loaded) => configEditor(container, loaded, save, cancel, finishLabel),
    readAll,
    error,
  )
  const times = element('div', 'hr-times')
  pages[0].append(times)
  const duration = field(times, 'Round length (minutes)', element('input'))
  Object.assign(duration, {
    type: 'number',
    min: '0.05',
    max: '1440',
    step: 'any',
    required: true,
    value: config.minutes,
  })
  const quick = element('div', 'hr-quick')
  for (const [minutes, name] of [
    [15, '15 min'],
    [30, '30 min'],
    [60, '1 hr'],
    [120, '2 hr'],
  ]) {
    const button = element('button', '', name)
    button.type = 'button'
    button.onclick = () => {
      duration.value = minutes
    }
    quick.append(button)
  }
  times.append(quick)
  const grace = field(times, 'Grace period (seconds)', element('input'))
  Object.assign(grace, {
    type: 'number',
    min: 0,
    max: 120,
    step: 1,
    required: true,
    value: config.graceSeconds ?? 20,
  })
  times.append(element('small', '', 'Set grace to 0 to skip voting.'))
  const grouping = element('fieldset', 'hr-teams')
  grouping.innerHTML = `
    <legend>Projects</legend>
    <div><label><input type="radio" name="grouping" value="solo" checked>Solo</label>
    <label><input type="radio" name="grouping" value="random">Random teams</label></div>
    <fieldset><legend>Form teams</legend>
    <div><label><input type="radio" name="timing" value="before" checked>Before the spin</label>
    <label><input type="radio" name="timing" value="after">After prompt locks</label></div></fieldset>`
  pages[0].append(grouping)
  const timing = grouping.querySelector('fieldset')
  const random = grouping.querySelector('[value=random]')
  random.checked = ['before', 'after'].includes(config.teams)
  grouping.querySelector('[value=after]').checked = config.teams === 'after'
  grouping.onchange = () => {
    timing.hidden = !random.checked
  }
  grouping.onchange()
  const drafts = new Map()
  let current
  function switchActivity(kind) {
    error.textContent = ''
    if (!drafts.has(kind)) {
      const preset = activities[kind]
      const initial =
        kind === (config.kind || 'code')
          ? config
          : kind === 'code'
            ? defaultConfig
            : {
                kind,
                rules: preset.rules,
                showRules: config.showRules,
                wheels: preset.labels.map((label) => ({
                  label,
                  items: lists[label],
                })),
              }
      const rules = element('div', 'hr-fields')
      const constraints = element('div', 'hr-fields')
      const readRules = rulesEditor(rules, initial)
      const readers = initial.wheels.map((wheel, i) =>
        reelEditor(constraints, wheel, i),
      )
      let interpret
      if (kind === 'code') {
        interpret = check(
          constraints,
          'Interpret the prompt with AI',
          initial.interpret ?? false,
        )
        constraints.append(
          element(
            'small',
            '',
            'Runs on this device. About 90 MB on first use.',
          ),
        )
      }
      drafts.set(kind, { rules, constraints, readRules, readers, interpret })
    }
    current = drafts.get(kind)
    pages[1].replaceChildren(pages[1].firstElementChild, current.rules)
    pages[2].replaceChildren(pages[2].firstElementChild, current.constraints)
  }
  options.mount()
  const actions = element('div', 'hr-actions')
  const next = element('button', 'primary')
  next.type = 'submit'
  const back = element('button', '', '< Back')
  const quit = element('button', '', 'Cancel')
  back.type = quit.type = 'button'
  actions.append(back, next, quit)
  form.append(rail, content, actions)
  let step = 0
  function go(index, focus = true) {
    step = index
    error.textContent = ''
    pages.forEach((page, i) => {
      page.hidden = i !== step
      if (i === step) steps.children[i].setAttribute('aria-current', 'step')
      else steps.children[i].removeAttribute('aria-current')
    })
    back.disabled = step === 0
    next.textContent = step === 2 ? finishLabel : 'Next >'
    if (focus) {
      pages[step].firstElementChild.focus({ preventScroll: true })
      const dialog = form.closest('dialog')
      if (dialog) dialog.scrollTop = 0
    }
  }
  back.onclick = () => go(step - 1)
  quit.onclick = () => cancel()
  function validStep(index) {
    const invalid = pages[index].querySelector(':invalid')
    if (!invalid) return true
    if (step !== index) go(index)
    invalid.reportValidity()
    return false
  }
  function readAll() {
    error.textContent = ''
    const competition = options.read()
    if (!competition) return null
    const rules = current.readRules()
    const wheels = current.readers.map((read) => read())
    if (!pages.every((_, i) => validStep(i))) return null
    try {
      return validate({
        ...competition,
        minutes: duration.valueAsNumber,
        teams: random.checked ? form.elements.timing.value : 'solo',
        graceSeconds: grace.valueAsNumber,
        interpret: !!current.interpret?.checked,
        ...rules,
        wheels,
      })
    } catch (err) {
      error.textContent = err.message
      return null
    }
  }
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (next.disabled) return
    if (step < 2) {
      if (step === 1) current.readRules()
      if (validStep(step) && options.read()) go(step + 1)
      return
    }
    const nextConfig = readAll()
    if (!nextConfig) return
    next.disabled = back.disabled = quit.disabled = true
    try {
      await save(nextConfig)
    } catch (err) {
      error.textContent = err.message || 'Could not save settings.'
    } finally {
      next.disabled = back.disabled = quit.disabled = false
    }
  }
  go(0, false)
  container.replaceChildren(form)
}
