/**
 * Helpers de `dateKey` ("YYYY-MM-DD").
 *
 * dateKey e string ordenavel: comparacao lexicografica == comparacao
 * cronologica, e o Firestore faz range query em string sem indice especial.
 * Nenhuma conversao de fuso no caminho — e por isso que ela existe.
 */

const pad = (n: number) => String(n).padStart(2, '0')

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Meia-noite local. Use so para formatar/exibir. */
export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function isWithinPeriod(key: string, startKey: string, endKey: string): boolean {
  return key >= startKey && key <= endKey
}

/**
 * Dias corridos do periodo, inclusivo nas duas pontas.
 * Conta em UTC de proposito: horario de verao mudaria o resultado se
 * a diferenca fosse tirada de datas locais.
 */
export function countDaysInclusive(startKey: string, endKey: string): number {
  const utc = (key: string) => {
    const [y, m, d] = key.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  const diff = utc(endKey) - utc(startKey)
  if (diff < 0) return 0
  return Math.round(diff / 86_400_000) + 1
}

/** Soma dias a uma dateKey. Aritmetica em UTC, imune a horario de verao. */
export function addDaysToKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number)
  const result = new Date(Date.UTC(y, m - 1, d + days))
  return `${result.getUTCFullYear()}-${pad(result.getUTCMonth() + 1)}-${pad(result.getUTCDate())}`
}

/** Primeiro e ultimo dia do mes (month 1-12). */
export function monthPeriod(year: number, month: number) {
  const lastDay = new Date(year, month, 0).getDate()
  return {
    startDateKey: `${year}-${pad(month)}-01`,
    endDateKey: `${year}-${pad(month)}-${pad(lastDay)}`,
  }
}

export function currentMonthPeriod() {
  const now = new Date()
  return monthPeriod(now.getFullYear(), now.getMonth() + 1)
}

export function addMonths(year: number, month: number, delta: number) {
  const d = new Date(year, month - 1 + delta, 1)
  return { year: d.getFullYear(), month: d.getMonth() + 1 }
}

export const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const

export const MONTH_SHORT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
] as const
