import { validatePitch } from './pitch.js'
export { validatePitch }
// No prompt leaves this device for inference. The caller decides whether to
// share the finished pitch with the room. Treat all output as plain text.
const failure = () => new Error('No usable pitch this time.')
function triple(items) {
  if (
    !Array.isArray(items) ||
    items.length !== 3 ||
    items.some((x) => typeof x !== 'string' || !x.trim() || x.length > 100)
  )
    throw failure()
  return items.map((x) =>
    x
      .replace(/[<>|\u0000-\u001f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  )
}
export function makePrompt(picks, labels) {
  picks = triple(picks)
  labels = triple(labels)
  const standard = labels.join('/') === 'Product/Customer/Revenue'
  const [a, b, c] = picks
  const prefix = standard
    ? 'Build ' + a + ' for ' + b + ' that lets them'
    : 'Turn “' + a + '”, “' + b + '” and “' + c + '” into a business. Sell a'
  const suffix = standard
    ? ' ' + c[0].toUpperCase() + c.slice(1).replace(/[.!?]+$/, '') + '.'
    : ''
  const brief = labels
    .slice(0, standard ? 2 : 3)
    .map((label, i) => label + ' = ' + picks[i])
    .join(', ')
  const prompt =
    '<|im_start|>system\nInvent one specific product to sell. Use the three clues together. Complete one simple sentence. Give a concrete example.<|im_end|>\n<|im_start|>user\n' +
    brief +
    '<|im_end|>\n<|im_start|>assistant\n' +
    prefix
  return { prompt, prefix, suffix }
}
export function finishPitch(plan, raw) {
  if (typeof raw !== 'string') throw failure()
  const sentence = raw.trim().match(/^(.+?[.!?])(?:\s|$)/)?.[1]
  if (!sentence || sentence.split(/\s+/).length < 4) throw failure()
  return validatePitch(plan.prefix + ' ' + sentence + plan.suffix)
}
let worker, loading, active, idle
const listeners = new Set()
function report(text) {
  for (const fn of listeners) fn?.(text)
}
function stop(error) {
  clearTimeout(idle)
  worker?.terminate()
  worker = null
  loading = null
  active?.reject(error)
}
function request(data, timeout) {
  clearTimeout(idle)
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => stop(Error('The local model took too long.')),
      timeout,
    )
    function finish(fn, value) {
      clearTimeout(timer)
      active = null
      if (worker) idle = setTimeout(() => stop(), 180000)
      fn(value)
    }
    active = { reject: (error) => finish(reject, error) }
    worker.onerror = () =>
      stop(Error('This browser could not start the local model.'))
    worker.onmessageerror = () => stop(failure())
    worker.onmessage = ({ data }) => {
      if (data.status) return report(data.status)
      if (data.error) return stop(Error('The local model could not run.'))
      finish(resolve, data)
    }
    worker.postMessage(data)
  })
}
async function watching({ signal, onStatus }, fn) {
  signal?.throwIfAborted()
  const abort = () => stop(signal.reason)
  signal?.addEventListener('abort', abort, { once: true })
  listeners.add(onStatus)
  try {
    return await fn()
  } finally {
    listeners.delete(onStatus)
    signal?.removeEventListener('abort', abort)
  }
}
function ready() {
  if (!worker) {
    worker = new Worker('/inference/worker.js', { type: 'module' })
    loading = request({}, 150000)
  }
  return loading
}
export async function warmup(options = {}) {
  await watching(options, ready)
}
export async function interpret(picks, labels, options = {}) {
  const plan = makePrompt(picks, labels)
  return watching(options, async () => {
    await ready()
    options.signal?.throwIfAborted()
    if (active) throw Error('The local model is busy.')
    const response = await request({ prompt: plan.prompt }, 35000)
    return finishPitch(plan, response.text)
  })
}
