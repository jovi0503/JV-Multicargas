import { describe, expect, it } from 'vitest'
import { addDaysToKey, countDaysInclusive, isWithinPeriod, monthPeriod } from './date'

describe('dateKey', () => {
  it('soma dias atravessando a virada do mês', () => {
    expect(addDaysToKey('2026-07-30', 3)).toBe('2026-08-02')
  })

  it('soma dias atravessando a virada do ano', () => {
    expect(addDaysToKey('2026-12-30', 5)).toBe('2027-01-04')
  })

  it('subtrai dias', () => {
    expect(addDaysToKey('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('acerta ano bissexto', () => {
    expect(addDaysToKey('2028-02-28', 1)).toBe('2028-02-29')
    expect(countDaysInclusive('2028-02-01', '2028-02-29')).toBe(29)
  })

  it('conta dias inclusivo nas duas pontas', () => {
    expect(countDaysInclusive('2026-08-01', '2026-08-07')).toBe(7)
    expect(countDaysInclusive('2026-08-01', '2026-08-01')).toBe(1)
  })

  it('devolve 0 quando o fim vem antes do início', () => {
    expect(countDaysInclusive('2026-08-10', '2026-08-01')).toBe(0)
  })

  it('compara período por string, sem converter fuso', () => {
    expect(isWithinPeriod('2026-08-01', '2026-08-01', '2026-08-31')).toBe(true)
    expect(isWithinPeriod('2026-08-31', '2026-08-01', '2026-08-31')).toBe(true)
    expect(isWithinPeriod('2026-07-31', '2026-08-01', '2026-08-31')).toBe(false)
  })

  it('monta o mês com o último dia certo', () => {
    expect(monthPeriod(2026, 2).endDateKey).toBe('2026-02-28')
    expect(monthPeriod(2028, 2).endDateKey).toBe('2028-02-29')
    expect(monthPeriod(2026, 8).endDateKey).toBe('2026-08-31')
  })
})

/**
 * O recorte que impede o painel de mostrar "-72%" todo dia 7.
 * Reproduz a regra do useDashboardData sem depender de React.
 */
describe('recorte da comparação com o período anterior', () => {
  const clip = (start: string, end: string, today: string, prevStart: string, prevEnd: string) => {
    const effectiveEnd = end > today ? today : end
    const elapsed = countDaysInclusive(start, effectiveEnd)
    const candidate = addDaysToKey(prevStart, elapsed - 1)
    return { elapsed, end: candidate < prevEnd ? candidate : prevEnd }
  }

  it('mês em curso compara só os dias já decorridos', () => {
    const result = clip('2026-08-01', '2026-08-31', '2026-08-07', '2026-07-01', '2026-07-31')
    expect(result.elapsed).toBe(7)
    expect(result.end).toBe('2026-07-07')
  })

  it('mês encerrado compara o mês inteiro', () => {
    const result = clip('2026-07-01', '2026-07-31', '2026-08-07', '2026-06-01', '2026-06-30')
    expect(result.elapsed).toBe(31)
    // Junho tem 30 dias: nao estica alem do fim do periodo anterior.
    expect(result.end).toBe('2026-06-30')
  })

  it('primeiro dia do mês compara com o primeiro dia do anterior', () => {
    const result = clip('2026-08-01', '2026-08-31', '2026-08-01', '2026-07-01', '2026-07-31')
    expect(result.elapsed).toBe(1)
    expect(result.end).toBe('2026-07-01')
  })
})
