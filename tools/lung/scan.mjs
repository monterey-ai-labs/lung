// Needs OpenToken’s own database, which isn’t in this repo. find.mjs does the same search on its own.
// Scheduled scans only contact the public index and the selected source tables.
// No scheduled call provisions a Tily sandbox or consumes model credits.
import { readFileSync, existsSync, mkdirSync, writeFileSync, renameSync } from 'node:fs'
import { publish, latest, close } from '../publish.mjs'
import { checkedPacket, download, papers, verify } from './source.mjs'
import { setTimeout as wait } from 'node:timers/promises'
const root = '.local/lung'
const path = root + '/scan.json'
const term = 'EGFR AND ("D770delinsGY" OR "D770>GY" OR "Asp770delinsGlyTyr" OR "Del D770 ins GY")'
function nextTime() {
  const d = new Date()
  d.setHours(8, 15, 0, 0)
  if (+d <= Date.now()) d.setDate(d.getDate() + 1)
  return +d
}
async function ids() {
  const url = new URL('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi')
  url.search = new URLSearchParams({ db: 'pmc', term, retmode: 'json', retmax: '2000' })
  const response = await fetch(url, { signal: AbortSignal.timeout(18000) })
  if (!response.ok) throw Error('Index unavailable')
  const { count, idlist } = (await response.json()).esearchresult
  if (
    !count ||
    idlist.length !== Number(count) ||
    idlist.length === 0 ||
    !idlist.every((n) => /^\d{1,10}$/.test(n))
  )
    throw Error('Incomplete index response')
  return [...new Set(idlist)]
}
async function scan() {
  mkdirSync(root, { recursive: true })
  const current = await latest('lung')
  if (!current || current.active || existsSync(root + '/running'))
    throw Error('Wait for the current review to finish')
  const prev = current.scan || {}
  const scheduled = process.argv.includes('--scheduled')
  let state = { ...prev, enabled: scheduled || !!prev.enabled }
  if (process.argv.includes('--disable')) {
    state.enabled = false
    state.next = null
  } else {
    const old = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null
    try {
      const list = await ids()
      const seen = new Set(old?.seen || [])
      const added = old ? list.filter((v) => !seen.has(v)) : []
      const newIds = [...added, ...(old?.newIds || [])]
        .filter((v) => !papers.some((p) => p.pmc === v))
        .slice(0, 30)
      const at = Date.now()
      writeFileSync(
        path + '.tmp',
        JSON.stringify({ seen: [...new Set([...list, ...seen])].slice(0, 5000), newIds, at }),
        { mode: 0o600 },
      )
      renameSync(path + '.tmp', path)
      state = { ...state, at, matches: list.length, newIds, added: added.length, unavailable: false }
    } catch {
      state = { ...state, unavailable: true }
    }
    const checks = []
    for (const p of papers) {
      const prior = current.rows.find((r) => r.pmc === p.pmc)
      if (!prior) continue
      try {
        const rec = checkedPacket(p, await download(p))
        const row = verify(p, rec, prior)
        checks.push({ pmc: p.pmc, state: row.observations === prior.observations ? 'matched' : 'changed' })
      } catch (e) {
        checks.push({
          pmc: p.pmc,
          state:
            /Study table changed|identifiers do not match|does not match|Missing study table|isolated variant/.test(
              e.message,
            )
              ? 'changed'
              : 'unavailable',
        })
      }
      await wait(380)
    }
    state.checks = checks
    state.attempt = Date.now()
    state.next = state.enabled ? nextTime() : null
  }
  const fresh = await latest('lung')
  if (fresh.at !== current.at || existsSync(root + '/running'))
    throw Error('Concurrent review, skipping stale write')
  await publish('lung', { ...fresh, at: Date.now(), scan: state })
  console.log(
    'Public index',
    state.matches,
    'candidates. New',
    state.added,
    'tables checked',
    state.checks?.length,
    'enabled',
    state.enabled,
  )
  if (state.unavailable || state.checks?.some((c) => c.state !== 'matched')) process.exitCode = 1
}
try {
  await scan()
} finally {
  await close()
}
