import { Wllama } from '@wllama/wllama'
// Wllama resolves the WASM URL using document.baseURI, even in a worker.
globalThis.document = { baseURI: self.location.href }
const status = (text) => postMessage({ status: text })
const hash = async (data) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), (v) =>
    v.toString(16).padStart(2, '0'),
  ).join('')
async function chunk(cache, id) {
  if (!/^[a-f0-9]{64}$/.test(id)) throw Error('Invalid model manifest')
  const url = new URL(id + '.bin', self.location.href).href
  const hit = await cache?.match(url).catch(() => null)
  if (hit) {
    const bytes = await hit.arrayBuffer()
    if ((await hash(bytes)) === id) return bytes
  }
  const response = await fetch(url)
  if (!response.ok) throw Error('Model download failed')
  const bytes = await response.arrayBuffer()
  if ((await hash(bytes)) !== id) throw Error('Model download was incomplete')
  await cache?.put(url, new Response(bytes)).catch(() => {})
  return bytes
}
async function load() {
  const parts = await (await fetch('./parts.json')).json()
  let cache
  try {
    cache = await caches.open('hackathon-smol-v1')
  } catch {}
  const files = []
  for (const [index, id] of parts.entries()) {
    status('Loading the local model (' + (index + 1) + ' of ' + parts.length + ')…')
    files.push(await chunk(cache, id))
  }
  status('Starting the local model…')
  const quiet = () => {}
  const model = new Wllama(
    { 'single-thread/wllama.wasm': new URL('./wllama.wasm', location.href).href },
    { suppressNativeLog: true, logger: { debug: quiet, log: quiet, warn: quiet, error: quiet } },
  )
  await model.loadModel([new Blob(files)], { n_threads: 1, n_ctx: 768, n_batch: 64 })
  return model
}
let model
onmessage = async ({ data }) => {
  try {
    model ??= await load()
    if (!data.prompt) {
      postMessage({ ready: true })
      return
    }
    status('Thinking up a pitch…')
    const done = new AbortController()
    const text = await model.createCompletion(data.prompt, {
      nPredict: 65,
      useCache: false,
      abortSignal: done.signal,
      onNewToken(_token, _piece, text) {
        if (/[.!?]\s/.test(text)) done.abort()
      },
      sampling: { temp: 0.25, top_p: 0.9, penalty_repeat: 1.12 },
    })
    await model.kvClear()
    postMessage({ text })
  } catch (error) {
    postMessage({ error: String(error.message || error) })
  }
}
