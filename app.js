// studies.json has the published results. PR: the tumor shrank, SD: it stayed stable, PD: it got worse.
// h() makes an element: h(tag, attributes, ...children).
import { Fragment, h, render } from 'preact'
import { useState } from 'preact/hooks'
import { ArrowRight, ArrowUpRight, Check, ChevronDown, ChevronRight, Dna, X } from './icons.js'
const studies = await fetch('./studies.json').then((r) => r.json())
const codes = ['PR', 'SD', 'PD']

const num = (n) => n.toLocaleString('en-US')

function reviewData(rows) {
  const results = { PR: 0, SD: 0, PD: 0 }
  const treatments = new Map()
  for (const row of rows) {
    for (const result of row.outcomes) {
      const { therapy } = result
      const entry = treatments.get(therapy) || { therapy, PR: 0, SD: 0, PD: 0, sources: [] }
      entry.sources.push(row)
      for (const code of codes) {
        results[code] += result[code]
        entry[code] += result[code]
      }
      treatments.set(therapy, entry)
    }
  }
  return {
    results,
    treatments: [...treatments.values()].sort((a, b) => b.PR - a.PR || b.SD - a.SD || b.PD - a.PD),
  }
}
const suffix = { PR: 'Partial response', SD: 'Stable disease', PD: 'Progression' }
const plain = { PR: 'Shrank', SD: 'Stable', PD: 'Worsened' }
const full = { PR: 'Tumors shrank', SD: 'Cancer stayed stable', PD: 'Cancer got worse' }

const countLabel = (n, one, many = one + 's') => num(n) + ' ' + (n === 1 ? one : many)

const pmcLink = (pmc) => 'https://pmc.ncbi.nlm.nih.gov/articles/PMC' + pmc + '/'

const drug = (therapy) => (therapy === 'EGFR-TKI response' ? 'EGFR inhibitor, unspecified' : therapy)
const link = { target: '_blank', rel: 'noopener noreferrer' }

const tableLink = (row) => pmcLink(row.pmc) + '#' + row.id

function Study({ row }) {
  return h(
    'section',
    { class: 'evStudy' },
    h(
      'div',
      { class: 'evSource' },
      h('b', null, row.title, ' · ', row.year),
      h('a', { ...link, href: tableLink(row) }, row.table, ' ', h(ArrowUpRight, { size: 13 })),
    ),
    row.outcomes.map((o) =>
      h(
        'div',
        { class: 'evObservation', key: o.therapy },
        h('span', null, drug(o.therapy)),
        h(
          'div',
          null,
          codes
            .filter((k) => o[k] > 0)
            .map((k) => h('span', { class: 'evBadge ev' + k }, o[k], ' ', suffix[k])),
        ),
      ),
    ),
    row.pmc === '11323489' && h('p', null, 'Three treatment observations came from two people.'),
    row.pmc === '8700411' &&
      h(
        'p',
        null,
        'Only the authors’ own report counts. Seven previously published entries were excluded.',
      ),
    row.pmc === '7400778' && h('p', null, 'Four treatment observations came from two people.'),
    h(
      'div',
      { class: 'evLinks' },
      h(
        'a',
        { ...link, href: 'https://pubmed.ncbi.nlm.nih.gov/' + row.pmid + '/' },
        'PMID ',
        row.pmid,
        ' ',
        h(ArrowUpRight, { size: 12 }),
      ),
      h(
        'a',
        {
          ...link,
          href:
            'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id=' +
            row.pmc +
            '&retmode=xml',
        },
        'Source XML ',
        h(ArrowUpRight, { size: 12 }),
      ),
    ),
  )
}

function Outcomes({ report, data, view, select }) {
  const { results } = data
  const { observations, verified, total } = report
  const chosen = view === 'treatments' || codes.includes(view)
  return h(
    'div',
    { class: 'evHero' },
    h(
      'div',
      { class: 'evLead' },
      h(
        'div',
        { class: 'evHeadline' },
        h('span', null, h(Dna, { size: 17 }), ' EGFR D770delinsGY'),
        h('strong', { key: observations }, num(observations)),
        h('b', null, 'treatment ', observations === 1 ? 'result' : 'results'),
        h(
          'span',
          null,
          verified
            ? 'from ' + countLabel(verified, 'published study', 'published studies')
            : total
              ? countLabel(total, 'study', 'studies') + ' selected'
              : 'Awaiting studies',
        ),
        observations > 0 &&
          h(
            'button',
            { 'aria-expanded': chosen, onClick: () => select(chosen ? null : 'treatments') },
            chosen ? 'Hide treatments' : 'See treatments',
            ' ',
            chosen ? h(X, { size: 14 }) : h(ArrowRight, { size: 15 }),
          ),
      ),
    ),
    observations > 0 &&
      h(
        'div',
        { class: 'evBreakdown' },
        h(
          'div',
          {
            class: 'evStrip',
            'data-focus': view,
            'aria-hidden': 'true',
            key: codes.map((k) => results[k]).join('-'),
          },
          codes.map(
            (k) =>
              results[k] > 0 &&
              h(
                'div',
                { class: 'ev' + k, key: k, style: { flex: results[k] } },
                Array.from({ length: observations > 40 ? 1 : results[k] }, (_, n) => h('i', { key: n })),
              ),
          ),
        ),
        h(
          'div',
          { class: 'evLegend' },
          codes.map((k) =>
            h(
              'button',
              {
                key: k,
                class: 'ev' + k,
                disabled: !results[k],
                'aria-label': full[k] + ' · ' + countLabel(results[k], 'result'),
                'aria-expanded': view === k,
                onClick: () => select(k),
              },
              h('i', null),
              h('b', null, results[k]),
              ' ',
              plain[k].toLowerCase(),
              h(ChevronRight, { size: 13 }),
            ),
          ),
        ),
      ),
  )
}

function Treatments({ data, filter }) {
  const selected = codes.includes(filter)
  const paper = studies.find((row) => row.pmc === '4467419')
  return h(
    'div',
    { class: 'evPanel' },
    h('b', null, selected ? full[filter] : 'What happened after treatment?'),
    h(
      'p',
      null,
      selected
        ? 'All reported results for treatments in this group are shown below.'
        : 'The same treatment sometimes had different results. These studies are too small to rank treatments.',
    ),
    data.treatments
      .filter((item) => !selected || item[filter])
      .map((item) =>
        h(
          'div',
          { class: 'evTreatment', key: item.therapy },
          h('b', null, drug(item.therapy)),
          h(
            'div',
            { class: 'evTags' },
            codes.map(
              (k) =>
                item[k] > 0 && h('span', { class: 'evBadge ev' + k, key: k }, plain[k], ' · ', item[k]),
            ),
          ),
          paper &&
            item.sources.includes(paper) &&
            h(
              'p',
              null,
              'One patient’s tumor shrank on this combination. At 42 months, their cancer still hadn’t worsened.',
            ),
          h(
            'div',
            { class: 'evLinks' },
            item.sources.map((row) =>
              h(
                'a',
                { key: row.pmc, ...link, href: tableLink(row) },
                row.title.split(' ')[0],
                ' ',
                row.year,
                ' ',
                h(ArrowUpRight, { size: 12 }),
              ),
            ),
          ),
        ),
      ),
  )
}

function Studies({ report }) {
  return h(
    'div',
    { class: 'evPanel' },
    h('b', null, 'Published studies'),
    h('p', null, 'Open a study for the treatment names and original table.'),
    report.rows.map((row) =>
      h(
        'details',
        { key: row.pmc, class: 'evPaper' },
        h(
          'summary',
          null,
          h('span', null, row.title, ' ', row.year),
          h('span', null, countLabel(row.observations, 'result'), h(ChevronDown, { size: 15 })),
        ),
        h(Study, { row }),
      ),
    ),
    h(
      'details',
      { class: 'evMethod' },
      h('summary', null, 'How we check results'),
      h(
        'p',
        null,
        'We look for this exact change in the EGFR gene, also called D770>GY or Del D770 ins GY. We check the paper, the table, the treatment name and each count against PubMed Central. We count each table once.',
      ),
      h(
        'p',
        null,
        'A partial response means the cancer shrank. Stable disease means it changed little. Progression means it got worse. One person may have tried several treatments. These records cannot tell us which treatment to choose.',
      ),
    ),
  )
}

function Lung() {
  const [view, setView] = useState(null)
  const select = (next) => setView(next === view ? null : next)
  const report = {
    rows: studies,
    observations: studies.reduce((n, row) => n + row.observations, 0),
    verified: studies.length,
  }
  const data = reviewData(studies)
  return h(
    'section',
    { class: 'evBox', 'aria-label': 'Lung cancer research' },
    h(Outcomes, { report, data, view, select }),
    h(
      'div',
      { class: 'evBody' },
      h(
        'p',
        { class: 'evCaution' },
        'A patient can have several results. These studies can’t tell us how close we are to a cure.',
      ),
      (view === 'treatments' || codes.includes(view)) && h(Treatments, { data, filter: view }),
      h(
        'div',
        { class: 'evSteps' },
        h(
          'button',
          { 'aria-expanded': view === 'studies', onClick: () => select('studies') },
          h('span', null, h(Check, { size: 13 })),
          h('b', null, countLabel(report.verified, 'study', 'studies'), ' checked'),
          h(ChevronDown, { size: 14 }),
        ),
      ),
      view === 'studies' && h(Studies, { report }),
    ),
  )
}
render(h(Lung, null), document.querySelector('main'))
