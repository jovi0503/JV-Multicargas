/**
 * Formatacao pt-BR — §61.
 *
 * §27: metrica que nao pode ser calculada exibe "—". Nunca NaN, Infinity
 * ou #DIV/0!. Por isso todo formatter aceita null e testa isFinite: um
 * `safeDivide` esquecido em qualquer tela morre aqui, nao na cara do usuario.
 */
import { fromDateKey } from './date'

export const EMPTY = '—'

const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })

const oneDecimal = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

const twoDecimals = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const tons2 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

function usable(value: number | null | undefined): value is number {
  return value !== null && value !== undefined && Number.isFinite(value)
}

// —— dinheiro ——————————————————————————————————————————————

export function moneyToCents(reais: number): number {
  return Math.round(reais * 100)
}

export function centsToMoney(cents: number): number {
  return cents / 100
}

/** Recebe CENTAVOS. `formatCurrency(123456)` => "R$ 1.234,56" */
export function formatCurrency(cents: number | null | undefined): string {
  if (!usable(cents)) return EMPTY
  return brl.format(cents / 100)
}

/** Eixo de grafico: "R$ 12,3 mil" */
export function formatCurrencyCompact(cents: number | null | undefined): string {
  if (!usable(cents)) return EMPTY
  const reais = cents / 100
  if (Math.abs(reais) >= 1000) return `R$ ${oneDecimal.format(reais / 1000)} mil`
  return brl.format(reais)
}

// —— outras unidades ——————————————————————————————————————

export function formatKm(km: number | null | undefined): string {
  if (!usable(km)) return EMPTY
  return `${decimal.format(km)} km`
}

export function formatHours(hours: number | null | undefined): string {
  if (!usable(hours)) return EMPTY
  return `${decimal.format(hours)} h`
}

/** Carga: "32,5 t". Ate duas casas, sem zeros a mais ("32 t", nao "32,00 t"). */
export function formatTons(tons: number | null | undefined): string {
  if (!usable(tons)) return EMPTY
  return `${tons2.format(tons)} t`
}

/** Consumo: "3,06 km/L". Virgula decimal como no resto do sistema. */
export function formatKmPerLiter(value: number | null | undefined): string {
  if (!usable(value)) return EMPTY
  return `${twoDecimals.format(value)} km/L`
}

export function formatLiters(value: number | null | undefined): string {
  if (!usable(value)) return EMPTY
  return `${oneDecimal.format(value)} L`
}

export function formatPercent(pct: number | null | undefined): string {
  if (!usable(pct)) return EMPTY
  return `${oneDecimal.format(pct)}%`
}

/** Variacao vs periodo anterior: "+12,5%" */
export function formatDelta(pct: number | null | undefined): string {
  if (!usable(pct)) return EMPTY
  const sign = pct > 0 ? '+' : ''
  return `${sign}${oneDecimal.format(pct)}%`
}

export function formatDateKey(key: string | null | undefined): string {
  if (!key) return EMPTY
  return fromDateKey(key).toLocaleDateString('pt-BR')
}
