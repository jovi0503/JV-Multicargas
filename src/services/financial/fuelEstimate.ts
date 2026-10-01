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
  // 'status' so e usado por reconcileTripFuel, mas o tipo e compartilhado —
  // estimateTripFuel simplesmente ignora o campo.
  trip: Pick<Trip, 'id' | 'distanceKm' | 'vehicleId' | 'status'>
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

export type FuelReconciliation = {
  /** Diesel realmente lancado na viagem. */
  spentCents: number
  /** O que o percurso deveria consumir, pelo consumo medido do veiculo. */
  expectedCents: number
  /** Positivo = falta lancar; negativo = lancado a mais que o esperado. */
  missingCents: number
  /** Consumo que o diesel lancado implica para o km da viagem. */
  impliedKmPerLiter: number
  /** Consumo medido nos abastecimentos de tanque cheio. */
  measuredKmPerLiter: number
  /**
   * Os dois consumos discordam a ponto de um deles estar errado.
   *
   * Nao diz QUAL: pode faltar abastecimento na viagem, ou o odometro de um
   * abastecimento pode ter sido digitado errado. Quem sabe e o dono.
   *
   * So considera "faltaria lancar" (missingCents > 0) divergente quando a
   * viagem ja fechou — ver nota em `reconcileTripFuel`.
   */
  divergent: boolean
}

/**
 * A partir de quanto os dois consumos discordam vale avisar.
 *
 * ponytail: limiar fixo de 25%. Diferenca menor cabe em carga, relevo e
 * transito; maior costuma ser dado errado. Se gerar aviso demais na pratica,
 * virar configuracao por veiculo.
 */
const DIVERGENCE_THRESHOLD = 0.25

/**
 * Confere o diesel lancado contra o que o percurso deveria consumir.
 *
 * Complementa `estimateTripFuel`, que so age quando NAO ha diesel lancado.
 * Aqui e o contrario: a viagem tem diesel, mas pode estar incompleto — e o
 * caso da viagem em andamento, onde o gasto ainda esta chegando.
 *
 * `null` quando falta base para comparar: sem km, sem preco, sem consumo
 * medido ou sem diesel lancado.
 *
 * `distanceKm` e o trajeto INTEIRO, preenchido de uma vez na viagem — nao ha
 * campo de "km rodado ate agora". Entao numa viagem em andamento, faltar
 * diesel (`missingCents > 0`) e o estado normal: o motorista ainda nao
 * abasteceu o trajeto todo, nao e erro de lancamento. Ja gastar MAIS diesel
 * do que o trajeto inteiro deveria consumir (`missingCents < 0`) e esquisito
 * em qualquer momento — foi assim que a V-0006 pegou um abastecimento que na
 * verdade era de outra viagem. Por isso so a primeira direcao espera a
 * viagem fechar; a segunda alerta sempre.
 */
export function reconcileTripFuel({
  trip,
  efficiency,
  fleetKmPerLiter,
  pricePerLiterCents,
  tripExpenses,
  dieselCategoryId,
}: FuelEstimateInput): FuelReconciliation | null {
  const km = trip.distanceKm ?? 0
  if (km <= 0) return null
  if (!pricePerLiterCents || pricePerLiterCents <= 0) return null
  if (!dieselCategoryId) return null

  const spentCents = tripExpenses
    .filter((e) => e.categoryId === dieselCategoryId)
    .reduce((acc, e) => acc + e.amountCents, 0)
  if (spentCents <= 0) return null

  const measured = trip.vehicleId ? efficiency.get(trip.vehicleId)?.kmPerLiter : null
  const measuredKmPerLiter = measured && measured > 0 ? measured : fleetKmPerLiter
  if (!measuredKmPerLiter || measuredKmPerLiter <= 0) return null

  const expectedCents = Math.round((km / measuredKmPerLiter) * pricePerLiterCents)
  const impliedKmPerLiter = (km * pricePerLiterCents) / spentCents
  const missingCents = expectedCents - spentCents

  const outOfRange =
    Math.abs(impliedKmPerLiter - measuredKmPerLiter) / measuredKmPerLiter > DIVERGENCE_THRESHOLD

  return {
    spentCents,
    expectedCents,
    missingCents,
    impliedKmPerLiter,
    measuredKmPerLiter,
    divergent: missingCents < 0 ? outOfRange : outOfRange && trip.status === 'completed',
  }
}

/** Em lote, para a tabela de viagens. Espelha `estimateTripsFuel`. */
export function reconcileTripsFuel({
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
}): Map<string, FuelReconciliation> {
  const byTrip = new Map<string, Expense[]>()
  for (const expense of expenses) {
    if (!expense.tripId) continue
    const list = byTrip.get(expense.tripId)
    if (list) list.push(expense)
    else byTrip.set(expense.tripId, [expense])
  }

  const result = new Map<string, FuelReconciliation>()
  for (const trip of trips) {
    const check = reconcileTripFuel({
      trip,
      efficiency,
      fleetKmPerLiter,
      pricePerLiterCents,
      tripExpenses: byTrip.get(trip.id) ?? [],
      dieselCategoryId,
    })
    if (check) result.set(trip.id, check)
  }
  return result
}

/**
 * Quanto somar aos gastos para o diesel ficar completo.
 *
 * Sem diesel lancado, e a estimativa inteira. Com diesel parcial, e so o que
 * falta. Gastou mais que o esperado? Nao subtrai nada — o lancado e real, e o
 * esperado e que era estimativa.
 */
export function fuelGapCents(
  estimate: FuelEstimate | undefined,
  check: FuelReconciliation | undefined
): number {
  if (estimate) return estimate.cents
  if (check) return Math.max(0, check.missingCents)
  return 0
}
