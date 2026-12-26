// Icons from Lucide (lucide.dev), ISC licence.
import { h } from 'preact'

const icon =
  (paths) =>
  ({ size = 24 }) =>
    h(
      'svg',
      {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': 2,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'aria-hidden': 'true',
      },
      paths.map((d) => h('path', { d })),
    )

export const ArrowRight = icon(['M5 12h14', 'm12 5 7 7-7 7'])
export const ArrowUpRight = icon(['M7 7h10v10', 'M7 17 17 7'])
export const Check = icon(['M20 6 9 17l-5-5'])
export const ChevronDown = icon(['m6 9 6 6 6-6'])
export const ChevronRight = icon(['m9 18 6-6-6-6'])
export const Dna = icon([
  'm10 16 1.5 1.5',
  'm14 8-1.5-1.5',
  'M15 2c-1.798 1.998-2.518 3.995-2.807 5.993',
  'm16.5 10.5 1 1',
  'm17 6-2.891-2.891',
  'M2 15c6.667-6 13.333 0 20-6',
  'm20 9 .891.891',
  'M3.109 14.109 4 15',
  'm6.5 12.5 1 1',
  'm7 18 2.891 2.891',
  'M9 22c1.798-1.998 2.518-3.995 2.807-5.993',
])
export const X = icon(['M18 6 6 18', 'm6 6 12 12'])
