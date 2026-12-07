// Pin the same quantization as Homunculus. Split for Cloudflare's per-file cap.
import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { readFile, writeFile, copyFile, rename, rm, mkdtemp } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const dir = 'public/inference'
let staging
try {
  const hash = (data) => createHash('sha256').update(data).digest('hex')
  const digest = 'bcc3af2849ad6095af57e9b5cd43775256efdc66e306acb529172f92d0c04b03'
  const source =
    'https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/09816acd5d99df7be770d85ea30822623dab342c/SmolLM2-135M-Instruct-Q4_0.gguf'
  staging = await mkdtemp('.inference-build-')
  const manifest = await readFile(dir + '/parts.json', 'utf8')
    .then(JSON.parse)
    .catch(() => [])
  async function valid() {
    const full = createHash('sha256')
    for (const id of manifest) {
      if (!/^[a-f0-9]{64}$/.test(id)) return false
      const data = await readFile(dir + '/' + id + '.bin').catch(() => null)
      if (!data || hash(data) !== id) return false
      full.update(data)
    }
    return full.digest('hex') === digest
  }
  const reuse = await valid()
  if (!reuse) {
    const path = process.env.SMOLLM_GGUF || resolve('../homunculus/.cache/models', digest)
    let data = await readFile(path).catch(() => null)
    if (!data) {
      console.log('Downloading SmolLM2 135M Instruct (88 MiB, once)…')
      const response = await fetch(source, { signal: AbortSignal.timeout(180000) })
      if (!response.ok) throw Error('Model download returned ' + response.status)
      data = Buffer.from(await response.arrayBuffer())
    }
    if (hash(data) !== digest) throw Error('SmolLM2 checksum mismatch')
    const parts = [],
      size = 20 * 1024 * 1024
    for (let offset = 0; offset < data.length; offset += size) {
      const part = data.subarray(offset, offset + size),
        id = hash(part)
      await writeFile(staging + '/' + id + '.bin', part)
      parts.push(id)
    }
    await writeFile(staging + '/parts.json', JSON.stringify(parts))
  }
  await copyFile(
    'node_modules/@wllama/wllama/esm/single-thread/wllama.wasm',
    staging + '/wllama.wasm',
  )
  await build({
    entryPoints: ['scripts/interpreter-worker.js'],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    minify: true,
    outfile: staging + '/worker.js',
  })

  if (reuse) {
    for (const id of manifest) await copyFile(dir + '/' + id + '.bin', staging + '/' + id + '.bin')
    await copyFile(dir + '/parts.json', staging + '/parts.json')
  }
  await rm(dir, { recursive: true, force: true })
  await rename(staging, dir)
  staging = null
} catch (error) {
  console.warn('Optional local pitch model unavailable. The original prompt still works.', error.message)
  if (process.env.REQUIRE_INFERENCE === '1') throw error
} finally {
  if (staging) await rm(staging, { recursive: true, force: true })
}
