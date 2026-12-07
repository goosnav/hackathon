import { chunks, count, size } from './dictionary/words.js'

// Only unpack the short block that contains the draw or the excluded word.
function indexOf(word) {
  let lo = 0,
    hi = chunks.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (chunks[mid].slice(0, chunks[mid].indexOf(' ')) <= word) lo = mid + 1
    else hi = mid
  }
  if (!lo) return -1
  const offset = chunks[lo - 1].split(' ').indexOf(word)
  return offset < 0 ? -1 : (lo - 1) * size + offset
}

export function randomWord(randomIndex, exclude = new Set()) {
  const blocked = [
    ...new Set(Array.from(exclude, (word) => indexOf(word.toLowerCase()))),
  ]
    .filter((i) => i >= 0)
    .sort((a, b) => a - b)
  if (blocked.length === count) throw new RangeError('No words remain.')
  // Draw uniformly from the remaining positions and skip each hole in order.
  let i = randomIndex(count - blocked.length)
  for (const hole of blocked) if (i >= hole) i++
  return chunks[Math.floor(i / size)].split(' ')[i % size]
}
