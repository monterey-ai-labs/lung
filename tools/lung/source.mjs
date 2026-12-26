import { parseDocument } from 'htmlparser2'
import { findAll, textContent } from 'domutils'
import { createHash } from 'node:crypto'
export const papers = [
  { pmc: '11323489', pmid: '39143560', id: 'Tab5', title: 'Wu et al.', year: 2024 },
  { pmc: '8700411', pmid: '34944068', id: 'cells-10-03561-t001', title: 'Kobayashi et al.', year: 2021 },
  { pmc: '9679652', pmid: '36425568', id: 'T2', title: 'Yang et al.', year: 2022 },
  { pmc: '7400778', pmid: '32412152', id: 'mol212710-tbl-0002', title: 'Qin et al.', year: 2020 },
  { pmc: '5507146', pmid: '28717642', id: 'TB4', title: 'Wu et al.', year: 2017 },
  { pmc: '4467419', pmid: '25760241', id: 'T2', title: 'Tsigelny et al.', year: 2015 },
]
const tags = (node, name) => findAll((n) => n.name === name, node.children)
const clean = (n) => textContent(n).replace(/\s+/g, ' ').trim()
export function packet(meta, xml) {
  const root = parseDocument(xml, { xmlMode: true })
  const ids = Object.fromEntries(tags(root, 'article-id').map((t) => [t.attribs['pub-id-type'], clean(t)]))
  if (ids.pmcid !== 'PMC' + meta.pmc || ids.pmid !== meta.pmid)
    throw Error('Article identifiers do not match')
  const table = tags(root, 'table-wrap').find((t) => t.attribs.id === meta.id)
  if (!table) throw Error('Missing study table')
  const rows = tags(table, 'tr').map((tr) =>
    tr.children.filter((c) => ['th', 'td'].includes(c.name)).map(clean),
  )
  // Remove any demographic, case number and patient-history columns before handing off.
  const cols = {
    11323489: [1, 2, 6],
    8700411: [0, 1, 2],
    9679652: [0, 1, 2],
    7400778: [0, 1, 2, 3, 4],
    5507146: [0, 3, 4],
    4467419: [4, 6, 7],
  }[meta.pmc]
  const project = (row) => cols.map((i) => row[i] || '')
  // Kobayashi's table reprints seven prior exact-variant responses. Keep
  // only the original line marked “current report” and strip medication amounts.
  const isolated = rows
    .slice(1)
    .filter((row) => meta.pmc !== '8700411' || (row.at(-1) === 'current report' && row[0] === 'D770>GY'))
  if (meta.pmc === '8700411')
    for (const row of isolated) {
      if (!/^osimertinib(?=\s|[0-9]|$)/i.test(row[1])) throw Error('Study table changed')
      row[1] = 'Osimertinib'
    }
  const data = isolated
    .map(project)
    .filter((row) => /\b(?:D770delinsGY|D770>GY|Del D770 ins GY)\b/i.test(row[0]))
  if (!data.length || data.length > 100) throw Error('No isolated variant rows')
  const tableLabel = clean(tags(table, 'label')[0]).replace(/^table/i, 'Table')
  const record = {
    pmid: meta.pmid,
    pmc: meta.pmc,
    table: tableLabel,
    columns: project(rows[0]),
    rows: data,
  }
  const hash = createHash('sha256').update(JSON.stringify(record)).digest('hex')
  return { ...record, hash }
}
// Freeze the exact public fields used for this version of the review. A
// corrected or reformatted source must be inspected before it can score.
const pins = {
  11323489: 'c8dd92b996ad5ea5c3735864b77c06d139ac3b676531d7ea86a7d6e87ec92465',
  8700411: 'd616879c15607f6ef1ff57382805066c5674136fb0a882ae108087a7993db190',
  9679652: '6670c7d207ebad580666c157af378d0f26fefad6e66142d29c48828e54e04b26',
  7400778: 'da2ef4bd5a53cf55f311b0930a070177462175c723e217854317badf500393ca',
  5507146: '04a33cdc6a269e40806dc9d1540262718d7d1f557933713d4b28e5355be4056a',
  4467419: '04e3957747f5dee945cbdb0d4f20e30acbf0a67f60df62bac64ad9343b07772c',
}
export function checkedPacket(meta, xml) {
  const record = packet(meta, xml)
  if (record.hash !== pins[meta.pmc]) throw Error('Study table changed, review required')
  return record
}
const norm = (s) =>
  String(s)
    .replace(/[‐‑–—]/g, '-')
    .trim()
    .toLowerCase()
function invariant(ok) {
  if (!ok) throw Error('Review does not match the published table')
}
export function verify(meta, record, review) {
  const { hash, ...raw } = record
  invariant(hash === createHash('sha256').update(JSON.stringify(raw)).digest('hex'))
  invariant(record.pmc === meta.pmc && record.pmid === meta.pmid && pins[meta.pmc] === record.hash)
  invariant(
    review?.pmid === record.pmid && review?.table === record.table && Array.isArray(review?.outcomes),
  )
  const totals = new Map()
  function count(therapy, code, n = 1) {
    invariant(therapy && ['PR', 'SD', 'PD'].includes(code) && Number.isSafeInteger(n) && n > 0)
    const row = totals.get(therapy) || { therapy, PR: 0, SD: 0, PD: 0 }
    row[code] += n
    totals.set(therapy, row)
  }
  function counted(therapy, text) {
    const m = text.match(/^(\d+) (PR|SD|PD)$/)
    invariant(m)
    count(therapy, m[2], Number(m[1]))
  }
  for (const cells of record.rows) {
    switch (meta.pmc) {
      case '8700411':
        invariant(cells[0] === 'D770>GY')
        count(cells[1], cells[2])
        break
      case '11323489':
      case '9679652':
        invariant(cells[0] === 'D770delinsGY')
        count(cells[1], cells[2])
        break
      case '7400778':
        invariant(cells[0] === 'D770delinsGY (n = 2)')
        for (let i = 1; i < cells.length; i++) if (cells[i]) counted(record.columns[i], cells[i])
        break
      case '5507146':
        invariant(cells[0] === 'Del D770 ins GY' && cells[1] === '1')
        counted(record.columns[2], cells[2])
        break
      case '4467419':
        invariant(
          cells[0] === 'exon 20 (D770>GY)' &&
            cells[1].startsWith('Partial response,') &&
            cells[2] === 'Received cetuximab with erlotinib',
        )
        count('Cetuximab + erlotinib', 'PR')
        break
      default:
        throw Error('Unknown study')
    }
  }
  invariant(totals.size > 0 && totals.size === review.outcomes.length)
  const outcomes = [...totals.values()]
  for (const row of outcomes) {
    const matches = review.outcomes.filter((o) => norm(o?.therapy) === norm(row.therapy))
    invariant(matches.length === 1 && ['PR', 'SD', 'PD'].every((k) => matches[0][k] === row[k]))
  }
  const observations = outcomes.reduce((n, o) => n + o.PR + o.SD + o.PD, 0)
  return { ...meta, hash: record.hash, table: record.table, outcomes, observations }
}
export const xmlUrl = (pmc) => 'https://www.ebi.ac.uk/europepmc/webservices/rest/PMC' + pmc + '/fullTextXML'
async function retrieve(url, request) {
  const response = await request(url, { signal: AbortSignal.timeout(20000) })
  if (!response.ok) throw Error('Public table unavailable')
  return response.text()
}
export async function download(meta, request = fetch) {
  // Use a mirror only for a failed request. A changed table must still stop the review.
  const url =
    'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id=' + meta.pmc + '&retmode=xml'
  const xml = await retrieve(url, request).catch(() => retrieve(xmlUrl(meta.pmc), request))
  checkedPacket(meta, xml)
  return xml
}
