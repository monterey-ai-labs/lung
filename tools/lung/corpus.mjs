import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { setTimeout as sleep } from 'node:timers/promises'
import { papers, xmlUrl } from './source.mjs'
const run = promisify(execFile)
const root = '.local/lung'
const seen = JSON.parse(readFileSync(root + '/scan.json')).seen
const queue = seen.filter((id) => /^\d+$/.test(id) && !papers.some((p) => p.pmc === id)).slice(0, 100)
mkdirSync(root + '/corpus', { recursive: true })
async function lane() {
  while (queue.length) {
    const id = queue.shift(),
      path = root + '/corpus/' + id + '.xml'
    if (existsSync(path)) continue
    try {
      const { stdout } = await run('/usr/bin/curl', ['-fsSL', '--max-time', '18', xmlUrl(id)], {
        maxBuffer: 8_000_000,
      })
      if (!stdout.includes('<article ')) throw Error()
      writeFileSync(path, stdout)
      console.log(id, 'available')
    } catch {
      console.log(id, 'missing')
    }
    await sleep(460)
  }
}
await Promise.all([lane(), lane(), lane(), lane()])
