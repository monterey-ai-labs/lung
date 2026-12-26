import { parseDocument } from 'htmlparser2'
import { textContent, findAll } from 'domutils'
import { existsSync, readFileSync } from 'node:fs'
import { papers } from './source.mjs'
import { createHash } from 'node:crypto'

const root = '.local/lung'
const tags = (node, name) => findAll((n) => n.name === name, node.children)
const clean = (n) => textContent(n).replace(/\s+/g, ' ').trim()
const variant = /\b(?:D770delinsGY|D770>GY|Del D770 ins GY|Asp770delinsGlyTyr)\b/i
const codes =
  /\b(PR|SD|PD|CR|partial response|stable disease|progressive disease|disease progression|complete response|partial remission|no response|response rate|PFS|survival|IC50|ORR|genotyping|first.line|second.line|case report|literature review|systematic review|meta.analysis|retrospective|cell lines|gefitinib|erlotinib|osimertinib|dacomitinib|afatinib|cetuximab|amivantamab|mobocertinib|poziotinib|furmonertinib|sunvozertinib|TKIs?|almonertinib)\b/gi
const flags = (text) => [...new Set((text.match(codes) || []).map((x) => x.toLowerCase()))].slice(0, 18)
export const classify = `Read this short list of public PubMed Central evidence descriptors. The source data contains only public accession numbers and whitelisted tags from titles, exact-variant rows, associated headers, and sentences mentioning EGFR D770delinsGY or its aliases. No tools, code generation or browsing. Classify each article for further review. Do not infer treatment effects, advise patients or invent any data. Return ONLY a JSON object with one property "tags", an object mapping every PMCID number WITHOUT the prefix PMC to a single lowercase string: "row" (a potentially primary exact-variant treatment response row, e.g. a regimen and PR/SD/PD, excluding lab results and summaries), "text" (possible clinical response in prose), "review" (prior evidence summarized), "other" (no direct outcome signals), or "missing" (full text unavailable). Prioritize distinguishing pooled responses, preclinical results, and reviews from potential primary evidence. Keep "missing" for inaccessible full texts. Do not repeat input or output any personal data.`
export function descriptor(id, title) {
  const path = root + '/corpus/' + id + '.xml'
  const item = { pmc: id, titleTags: flags(title) }
  if (!existsSync(path)) return { ...item, missing: true }
  const doc = parseDocument(readFileSync(path, 'utf8'), { xmlMode: true })
  const ids = tags(doc, 'article-id')
  if (!ids.some((n) => clean(n) === 'PMC' + id && n.attribs['pub-id-type'] === 'pmcid'))
    return { ...item, missing: true }
  const kind = tags(doc, 'article')[0]?.attribs?.['article-type']
  const tables = []
  for (const t of tags(doc, 'table-wrap')) {
    const rows = tags(t, 'tr').map(clean)
    // Cell separators preserve PR / SD abbreviations in adjacent columns.
    const matches = tags(t, 'tr')
      .map((tr) => tr.children.map(clean).join(' '))
      .filter((s) => variant.test(s))
    if (matches.length)
      tables.push({ header: flags(rows[0]), rows: matches.length, signals: flags(matches.join(' ')) })
  }
  const mentions = tags(doc, 'p')
    .flatMap((p) => clean(p).split(/(?<=[.?!])\s+/))
    .filter((s) => variant.test(s))
  return {
    ...item,
    kind: kind === 'review-article' ? 'review' : 'article',
    tables: tables.slice(0, 12),
    mentions: mentions.length,
    textTags: flags(mentions.join(' ')),
  }
}
export function batch(start) {
  const data = JSON.parse(readFileSync(root + '/summaries.json', 'utf8')).result
  const ids = data.uids
    .filter((id) => /^\d{1,10}$/.test(id) && !papers.some((p) => p.pmc === id))
    .slice(start, start + 14)
  const finished = new Set(
    readFileSync(root + '/corpus.log', 'utf8')
      .split('\n')
      .map((line) => line.split(' ')[0]),
  )
  if (!ids.length || ids.some((id) => !finished.has(id))) return null
  const items = ids.map((id) => descriptor(id, data[id].title))
  return { items, hash: createHash('sha256').update(JSON.stringify(items)).digest('hex') }
}
export function checkTags(r, items) {
  const out = {}
  for (const item of items) {
    const v = r.tags?.[item.pmc]
    if (!['row', 'text', 'review', 'other', 'missing'].includes(v))
      throw Error('Incomplete article classification')
    out[item.pmc] = item.missing ? 'missing' : v
  }
  return out
}
