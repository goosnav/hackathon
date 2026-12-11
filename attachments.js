// Store a single immutable revision per player, outside the room snapshot.
// Clients fetch content on demand using the room session and the revision ID.
export function attachmentKey(player) {
  return 'submission/' + player.id + '/' + player.attachment.id
}

// The browser exports still JPEGs. Check bounds before another device decodes one.
function validPhoto(data) {
  if (data.length > 720000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return false
  let bytes
  try {
    bytes = atob(data)
  } catch {
    return false
  }
  const word = (i) => bytes.charCodeAt(i) * 256 + bytes.charCodeAt(i + 1)
  if (word(0) !== 0xffd8 || word(bytes.length - 2) !== 0xffd9) return false
  for (let i = 2; i + 9 < bytes.length;) {
    const marker = word(i)
    const size = word(i + 2)
    if (marker < 0xff00 || size < 2 || i + 2 + size > bytes.length) return false
    if (marker === 0xffc0 || marker === 0xffc2) {
      const h = word(i + 5),
        w = word(i + 7)
      return size >= 11 && w > 0 && h > 0 && Math.max(w, h) <= 1920
    }
    if (marker === 0xffda) return false
    i += size + 2
  }
  return false
}

export async function prepareAttachment(file, check) {
  const { type, content } = file || {}
  check(typeof content === 'string', 'Choose a photo or text.')
  if (type === 'photo')
    check(validPhoto(content), 'Choose a smaller JPEG photo.')
  else
    check(
      type === 'text' &&
        content.length <= 60000 &&
        content.trim() &&
        !content.includes('\0'),
      'Use plain text up to 60,000 characters.',
    )
  const hash = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(type + content),
  )
  const id = Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
  return { type, id }
}
