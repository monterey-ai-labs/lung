// Lists every open paper that names the mutation, then checks that the six tables
// used on the page haven't changed. Writes .local/lung/scan.json and summaries.json.
import { mkdirSync, writeFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import { checkedPacket, download, papers } from './source.mjs'
const root = '.local/lung'
const term = 'EGFR AND ("D770delinsGY" OR "D770>GY" OR "Asp770delinsGlyTyr" OR "Del D770 ins GY")'
async function ask(tool, params) {
  const url = new URL('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/' + tool + '.fcgi')
  url.search = new URLSearchParams({ db: 'pmc', retmode: 'json', ...params })
  const response = await fetch(url, { signal: AbortSignal.timeout(18000) })
  if (!response.ok) throw Error('PubMed Central is unavailable')
  await wait(400)
  return response.json()
}
mkdirSync(root, { recursive: true })
const { count, idlist } = (await ask('esearch', { term, retmax: '2000' })).esearchresult
if (!idlist?.length || idlist.length !== Number(count)) throw Error('Incomplete search')
writeFileSync(root + '/scan.json', JSON.stringify({ seen: idlist, at: Date.now() }))
const result = { uids: idlist }
for (let i = 0; i < idlist.length; i += 100)
  Object.assign(result, (await ask('esummary', { id: idlist.slice(i, i + 100).join(',') })).result, { uids: idlist })
writeFileSync(root + '/summaries.json', JSON.stringify({ result }))
console.log(idlist.length, 'papers name the mutation')
for (const paper of papers) {
  const table = checkedPacket(paper, await download(paper))
  console.log(paper.title, paper.year, table.table, 'unchanged,', table.rows.length, 'matching rows')
  await wait(400)
}
