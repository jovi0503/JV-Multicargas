/**
 * Presets de periodo — §59.
 * Todo preset vira o mesmo par de dateKeys; nenhuma tela inventa o seu.
 */
import { endOfWeek, startOfWeek, subMonths } from 'date-fns'
import { addDaysToKey, MONTH_NAMES, monthPeriod, toDateKey } from './date'
import { formatDateKey } from './format'

export type PeriodRange = {
  startDateKey: string
  endDateKey: string
  label: string
}

export type PeriodPresetId =
  | 'today'
  | 'week'
  | 'fortnight'
  | 'half-1'
  | 'half-2'
  | 'month'
  | 'prev-month'
  | 'last-3'
  | 'last-6'
  | 'year'

const monthRangeBack = (monthsBack: number, label: string): PeriodRange => {
  const now = new Date()
  const from = subMonths(new Date(now.getFullYear(), now.getMonth(), 1), monthsBack)
  const to = monthPeriod(now.getFullYear(), now.getMonth() + 1)
  return {
    startDateKey: toDateKey(from),
    endDateKey: to.endDateKey,
    label,
  }
}

export function resolvePeriod(id: string): PeriodRange {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth() + 1

  // "month:2026-07" — mes especifico escolhido na lista
  if (id.startsWith('month:')) {
    const [y, m] = id.slice(6).split('-').map(Number)
    const range = monthPeriod(y, m)
    return { ...range, label: `${MONTH_NAMES[m - 1]} de ${y}` }
  }

  // "custom:2026-09-01:2026-09-10" — intervalo escolhido no botao "Escolher período"
  if (id.startsWith('custom:')) {
    const [, a, b] = id.split(':')
    const [startDateKey, endDateKey] = a <= b ? [a, b] : [b, a]
    return {
      startDateKey,
      endDateKey,
      label: `${formatDateKey(startDateKey)} – ${formatDateKey(endDateKey)}`,
    }
  }

  switch (id as PeriodPresetId) {
    case 'today': {
      const key = toDateKey(now)
      return { startDateKey: key, endDateKey: key, label: 'Hoje' }
    }
    case 'week':
      return {
        startDateKey: toDateKey(startOfWeek(now, { weekStartsOn: 1 })),
        endDateKey: toDateKey(endOfWeek(now, { weekStartsOn: 1 })),
        label: 'Esta semana',
      }
    case 'fortnight': {
      const key = toDateKey(now)
      return { startDateKey: addDaysToKey(key, -14), endDateKey: key, label: 'Quinzena' }
    }
    /*
     * Quinzena de calendario do mes corrente: 1-15 e 16-fim. A que esta em
     * curso para no dia de hoje em vez de ir ate o fim — mostrar dia 20 a 30
     * antes de o mes acabar seria mostrar dado que ainda nao aconteceu. A
     * outra metade, ja fechada, mostra o intervalo inteiro.
     */
    case 'half-1': {
      const mm = String(month).padStart(2, '0')
      const end = String(Math.min(now.getDate(), 15)).padStart(2, '0')
      return { startDateKey: `${year}-${mm}-01`, endDateKey: `${year}-${mm}-${end}`, label: '1ª quinzena' }
    }
    case 'half-2': {
      const mm = String(month).padStart(2, '0')
      const lastDay = new Date(year, month, 0).getDate()
      const end = now.getDate() >= 16 ? Math.min(now.getDate(), lastDay) : lastDay
      return {
        startDateKey: `${year}-${mm}-16`,
        endDateKey: `${year}-${mm}-${String(end).padStart(2, '0')}`,
        label: '2ª quinzena',
      }
    }
    case 'prev-month': {
      const prev = subMonths(now, 1)
      const range = monthPeriod(prev.getFullYear(), prev.getMonth() + 1)
      return { ...range, label: 'Mês anterior' }
    }
    case 'last-3':
      return monthRangeBack(2, 'Últimos 3 meses')
    case 'last-6':
      return monthRangeBack(5, 'Últimos 6 meses')
    case 'year':
      return {
        startDateKey: `${year}-01-01`,
        endDateKey: `${year}-12-31`,
        label: 'Este ano',
      }
    case 'month':
    default: {
      const range = monthPeriod(year, month)
      return { ...range, label: 'Este mês' }
    }
  }
}

/** Periodo imediatamente anterior, de mesma duracao — base do "vs periodo anterior". */
export function previousPeriodOf(range: PeriodRange): PeriodRange {
  const [ys, ms, ds] = range.startDateKey.split('-').map(Number)
  const [ye, me, de] = range.endDateKey.split('-').map(Number)
  const start = Date.UTC(ys, ms - 1, ds)
  const end = Date.UTC(ye, me - 1, de)
  const span = end - start + 86_400_000

  const prevEnd = new Date(start - 86_400_000)
  const prevStart = new Date(start - span)
  const key = (d: Date) =>
    `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`

  return {
    startDateKey: key(prevStart),
    endDateKey: key(prevEnd),
    label: 'Período anterior',
  }
}

/** Opcoes do seletor: atalhos + os ultimos 12 meses nomeados. */
export function periodOptions() {
  const now = new Date()
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = subMonths(new Date(now.getFullYear(), now.getMonth(), 1), i)
    const y = d.getFullYear()
    const m = d.getMonth() + 1
    return {
      id: `month:${y}-${String(m).padStart(2, '0')}`,
      label: `${MONTH_NAMES[m - 1]} de ${y}`,
    }
  })

  return {
    presets: [
      { id: 'today', label: 'Hoje' },
      { id: 'week', label: 'Esta semana' },
      { id: 'fortnight', label: 'Quinzena' },
      { id: 'half-1', label: '1ª quinzena' },
      { id: 'half-2', label: '2ª quinzena' },
      { id: 'month', label: 'Este mês' },
      { id: 'prev-month', label: 'Mês anterior' },
      { id: 'last-3', label: 'Últimos 3 meses' },
      { id: 'last-6', label: 'Últimos 6 meses' },
      { id: 'year', label: 'Este ano' },
    ],
    months,
  }
}
