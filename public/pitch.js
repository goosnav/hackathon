const failure = () => new Error('Invalid pitch.')
export function validatePitch(raw) {
  if (
    typeof raw !== 'string' ||
    /[<>\u0000-\u0008\u202a-\u202e\u2066-\u2069]|https?:\/\/|www\.|\b(?:system|assistant|user)\s*:|as an ai/i.test(
      raw,
    )
  )
    throw failure()
  const text = raw
    .trim()
    .replace(/^["“]|["”]$/g, '')
    .replace(/\s+/g, ' ')
  if (
    text.length < 20 ||
    text.length > 320 ||
    !/[.!?]$/.test(text) ||
    /(.{10,})\s*\1/i.test(text)
  )
    throw failure()
  const words = text.toLowerCase().match(/[\p{L}\d]+/gu) || []
  if (new Set(words).size < 5 || new Set(words).size < words.length * 0.46)
    throw failure()
  return text
}
