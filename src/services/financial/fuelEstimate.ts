/**
 * Diesel estimado de uma viagem.
 *
 * Existe porque diesel e comprado em tanque cheio e consumido ao longo de
 * varias viagens. Hoje o tanque inteiro cai na unica viagem que estava
 * vinculada ao abastecimento: aquela viagem parece pessima e todas as outras
 * parecem otimas. Ratear por km devolve a rentabilidade real de cada rota.
 *
 * ESTE NUMERO NAO E DINHEIRO. Nunca deve ser somado ao gasto do periodo nem
 * gravado como despesa — o diesel real ja esta la, lancado pelo abastecimento,
 * e contar os dois seria contar duas vezes. Serve para comparar rotas.
 */
import type { Expense, Trip } from '@/types'
import type { FuelEfficiency } from './reportCalculations'

export type FuelEstimate = {
  cents: number
  liters: number
  kmPerLiter: number
  pricePerLiterCents: number
  /** Consumo medido deste veiculo, ou media da frota quando ele nao tem. */
  basis: 'vehicle' | 'fleet'
}

export type FuelEstimateInput = {
  trip: Pick<Trip, 'id' | 'distanceKm' | 'vehicleId'>
  efficiency: Map<string, FuelEfficiency>
  fleetKmPerLiter: number | null
  pricePerLiterCents: number | null
  /** Despesas da viagem, para nao estimar o que ja foi lancado de verdade. */
  tripExpenses: Expense[]
  dieselCategoryId?: string
}

/** A viagem ja tem diesel real lancado? Entao nao ha o que estimar. */
export function hasRealDiesel(expenses: Expense[], dieselCategoryId?: string): boolean {
  if (!dieselCategoryId) return false
  return expenses.some((e) => e.categoryId === dieselCategoryId)
}

/**
 * `null` quando falta dado para uma conta honesta: sem km, sem preco ou sem
 * consumo medido. Melhor um traco na tela do que um numero inventado — a tela
 * inteira existe para o usuario confiar no que le.
 */
export function estimateTripFuel({
  trip,
  efficiency,
  fleetKmPerLiter,
  pricePerLiterCents,
  tripExpenses,
  dieselCategoryId,
}: FuelEstimateInput): FuelEstimate | null {
  if (hasRealDiesel(tripExpenses, dieselCategoryId)) return null

  const km = trip.distanceKm ?? 0
  if (km <= 0) return null
  if (!pricePerLiterCents || pricePerLiterCents <= 0) return null

  const measured = trip.vehicleId ? efficiency.get(trip.vehicleId)?.kmPerLiter : null
  const kmPerLiter = measured && measured > 0 ? measured : fleetKmPerLiter
  if (!kmPerLiter || kmPerLiter <= 0) return null

  const liters = km / kmPerLiter

  return {
    cents: Math.round(liters * pricePerLiterCents),
    liters,
    kmPerLiter,
    pricePerLiterCents,
    basis: measured && measured > 0 ? 'vehicle' : 'fleet',
  }
}

/** Em lote, para a tabela de viagens. */
export function estimateTripsFuel({
  trips,
  expenses,
  efficiency,
  fleetKmPerLiter,
  pricePerLiterCents,
  dieselCategoryId,
}: {
  trips: Trip[]
  expenses: Expense[]
  efficiency: Map<string, FuelEfficiency>
  fleetKmPerLiter: number | null
  pricePerLiterCents: number | null
  dieselCategoryId?: string
}): Map<string, FuelEstimate> {
  const byTrip = new Map<string, Expense[]>()
  for (const expense of expenses) {
    if (!expense.tripId) continue
    const list = byTrip.get(expense.tripId)
    if (list) list.push(expense)
    else byTrip.set(expense.tripId, [expense])
  }

  const result = new Map<string, FuelEstimate>()
  for (const trip of trips) {
    const estimate = estimateTripFuel({
      trip,
      efficiency,
      fleetKmPerLiter,
      pricePerLiterCents,
      tripExpenses: byTrip.get(trip.id) ?? [],
      dieselCategoryId,
    })
    if (estimate) result.set(trip.id, estimate)
  }
  return result
}
