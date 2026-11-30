// Download standalone files byte-for-byte. No bundling, rewriting or effects edits.
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
const names = process.argv.includes('--all') ? ['button', 'input', 'tabs', 'checkbox', 'toggle', 'progress'] : ['toggle']
const directory = fileURLToPath(new URL('../public/sakuga-vfx/', import.meta.url))
const snapshots = []
for (const name of names) {
  const url = `https://raw.githubusercontent.com/finktheartist/sakuga-vfx/main/${name}/${name}.js`
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  if (!bytes.toString('utf8').includes(`sakuga-${name}`) || !bytes.toString('utf8').includes('// >>> sakuga core')) throw new Error(`${name}: invalid upstream file`)
  snapshots.push({ name, bytes, url, sha256: createHash('sha256').update(bytes).digest('hex') })
}
await mkdir(directory, { recursive: true })
for (const { name, bytes, url, sha256 } of snapshots) {
  await writeFile(`${directory}/${name}.js`, bytes)
  await writeFile(`${directory}/${name}.source.json`, JSON.stringify({ url, sha256 }, null, 2) + '\n')
  console.log(`Saved complete upstream ${name}.js (${bytes.length} bytes)`)
}
