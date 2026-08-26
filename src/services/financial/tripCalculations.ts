/**
 * Rentabilidade por viagem — §30.
 *
 * §88: nada disto e gravado no documento da viagem. E sempre derivado dos
 * lancamentos, que sao a fonte de verdade.
 */
import type { Expense, Revenue, Trip } from '@/types'
import { safeDivide } from './financialCalculations'

export type TripProfitability = {
  tripId: string
  revenueCents: number
  expensesCents: number
  profitCents: number
  marginPct: number | null
  revenuePerKmCents: number | null
  expensePerKmCents: number | null
  profitPerKmCents: number | null
  profitPerHourCents: number | null
}

const sum = (values: number[]) => values.reduce((acc, n) => acc + n, 0)

export function calculateTripProfitability(
  trip: Pick<Trip, 'id' | 'distanceKm' | 'workedHours'>,
  tripRevenues: Revenue[],
  tripExpenses: Expense[]
): TripProfitability {
  const revenueCents = sum(
    tripRevenues.filter((r) => r.status !== 'canceled').map((r) => r.amountCents)
  )
  const expensesCents = sum(tripExpenses.map((e) => e.amountCents))
  const profitCents = revenueCents - expensesCents

  const km = trip.distanceKm ?? 0
  const hours = trip.workedHours ?? 0
  const marginRatio = safeDivide(profitCents, revenueCents)

  return {
    tripId: trip.id,
    revenueCents,
    expensesCents,
    profitCents,
    marginPct: marginRatio === null ? null : marginRatio * 100,
    revenuePerKmCents: safeDivide(revenueCents, km),
    expensePerKmCents: safeDivide(expensesCents, km),
    profitPerKmCents: safeDivide(profitCents, km),
    profitPerHourCents: safeDivide(profitCents, hours),
  }
}

/**
 * Versao em lote para as tabelas (§11, §12).
 * Agrupa por tripId em uma passada — a versao ingenua faria um filter por
 * linha e viraria O(viagens x lancamentos) na tela de listagem.
 */
export function calculateTripsProfitability(
  trips: Trip[],
  revenues: Revenue[],
  expenses: Expense[]
): Map<string, TripProfitability> {
  const revenuesByTrip = new Map<string, Revenue[]>()
  for (const revenue of revenues) {
    if (!revenue.tripId) continue
    const list = revenuesByTrip.get(revenue.tripId)
    if (list) list.push(revenue)
    else revenuesByTrip.set(revenue.tripId, [revenue])
  }

  const expensesByTrip = new Map<string, Expense[]>()
  for (const expense of expenses) {
    if (!expense.tripId) continue
    const list = expensesByTrip.get(expense.tripId)
    if (list) list.push(expense)
    else expensesByTrip.set(expense.tripId, [expense])
  }

  return new Map(
    trips.map((trip) => [
      trip.id,
      calculateTripProfitability(
        trip,
        revenuesByTrip.get(trip.id) ?? [],
        expensesByTrip.get(trip.id) ?? []
      ),
    ])
  )
}
