import { describe, expect, it } from 'vitest'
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
