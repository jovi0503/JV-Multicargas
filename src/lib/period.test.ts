import { afterEach, describe, expect, it, vi } from 'vitest'
import { toDateKey } from './date'
import { resolvePeriod } from './period'

describe('quinzena', () => {
  it('cobre os últimos 15 dias corridos até hoje', () => {
    const today = toDateKey(new Date())
    const range = resolvePeriod('fortnight')
    expect(range.endDateKey).toBe(today)
    expect(range.label).toBe('Quinzena')

    const days =
      (Date.parse(range.endDateKey) - Date.parse(range.startDateKey)) / 86_400_000 + 1
    expect(days).toBe(15)
  })
})

describe('quinzena de calendário do mês', () => {
  afterEach(() => vi.useRealTimers())

  it('no dia 23, a 1ª ficou fechada e a 2ª para em hoje', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 8, 23))

    expect(resolvePeriod('half-1')).toEqual({
      startDateKey: '2026-09-01',
      endDateKey: '2026-09-15',
      label: '1ª quinzena',
    })
    expect(resolvePeriod('half-2')).toEqual({
      startDateKey: '2026-09-16',
      endDateKey: '2026-09-23',
      label: '2ª quinzena',
    })
  })

  it('no dia 10, a 1ª para em hoje e a 2ª ainda não começou', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 8, 10))

    expect(resolvePeriod('half-1').endDateKey).toBe('2026-09-10')
    expect(resolvePeriod('half-2')).toEqual({
      startDateKey: '2026-09-16',
      endDateKey: '2026-09-30',
      label: '2ª quinzena',
    })
  })
})

describe('período personalizado', () => {
  it('usa as datas escolhidas', () => {
    expect(resolvePeriod('custom:2026-09-01:2026-09-10')).toEqual({
      startDateKey: '2026-09-01',
      endDateKey: '2026-09-10',
      label: '01/09/2026 – 10/09/2026',
    })
  })

  it('inverte se o fim vier antes do início', () => {
    const range = resolvePeriod('custom:2026-09-10:2026-09-01')
    expect(range.startDateKey).toBe('2026-09-01')
    expect(range.endDateKey).toBe('2026-09-10')
  })
})
