/**
 * Agregacoes de relatorio — §24.
 *
 * Funcoes puras, como o resto de `services/financial/`. Nenhuma delas
 * reimplementa formula: lucro, margem e por-km vem de
 * `calculateTripProfitability`, para o relatorio nunca discordar da tela de
 * viagem sobre o mesmo numero.
 */
import { safeDivide } from './financialCalculations'
import { calculateTripsProfitability, type TripProfitability } from './tripCalculations'
import type { Expense, FuelLog, Revenue, Trip, Vehicle } from '@/types'

export type RankedTrip = { trip: Trip; result: TripProfitability }

/** Viagens do maior para o menor lucro (§24). Canceladas ficam de fora. */
export function rankTripsByProfit(
  trips: Trip[],
  revenues: Revenue[],
  expenses: Expense[]
): RankedTrip[] {
  const valid = trips.filter((trip) => trip.status !== 'canceled')
  const profitability = calculateTripsProfitability(valid, revenues, expenses)

  return valid
    .map((trip) => ({ trip, result: profitability.get(trip.id)! }))
    .sort((a, b) => b.result.profitCents - a.result.profitCents)
}

export type GroupResult = {
  key: string
  label: string
  tripCount: number
  revenueCents: number
  expensesCents: number
  profitCents: number
  distanceKm: number
  profitPerKmCents: number | null
  marginPct: number | null
}

function summarize(key: string, label: string, entries: RankedTrip[]): GroupResult {
  const revenueCents = entries.reduce((acc, e) => acc + e.result.revenueCents, 0)
  const expensesCents = entries.reduce((acc, e) => acc + e.result.expensesCents, 0)
  const distanceKm = entries.reduce((acc, e) => acc + (e.trip.distanceKm ?? 0), 0)
  const profitCents = revenueCents - expensesCents
  const margin = safeDivide(profitCents, revenueCents)

  return {
    key,
    label,
    tripCount: entries.length,
    revenueCents,
    expensesCents,
    profitCents,
    distanceKm,
    profitPerKmCents: safeDivide(profitCents, distanceKm),
    marginPct: margin === null ? null : margin * 100,
  }
}

/**
 * Destinos mais rentaveis (§24).
 * Agrupa pelo destino, ou pelo rotulo da rota quando a viagem nao e de cidade
 * a cidade — e o caso de "retorno" e "coleta", que na planilha antiga ficavam
 * na mesma coluna de destino.
 */
export function calculateDestinationProfitability(ranked: RankedTrip[]): GroupResult[] {
  const groups = new Map<string, RankedTrip[]>()

  for (const entry of ranked) {
    const label = entry.trip.destination ?? entry.trip.routeLabel ?? 'Sem destino'
    const list = groups.get(label)
    if (list) list.push(entry)
    else groups.set(label, [entry])
  }

  return [...groups.entries()]
    .map(([label, entries]) => summarize(label, label, entries))
    .sort((a, b) => b.profitCents - a.profitCents)
}

/** Rentabilidade por veiculo (§24) — inclui o custo por km, que e o que compara frota. */
export function calculateVehicleProfitability(
  ranked: RankedTrip[],
  vehicles: Vehicle[]
): (GroupResult & { costPerKmCents: number | null })[] {
  const nameById = new Map(vehicles.map((v) => [v.id, v.name]))
  const groups = new Map<string, RankedTrip[]>()

  for (const entry of ranked) {
    const key = entry.trip.vehicleId ?? '__sem'
    const list = groups.get(key)
    if (list) list.push(entry)
    else groups.set(key, [entry])
  }

  return [...groups.entries()]
    .map(([key, entries]) => {
      const result = summarize(key, nameById.get(key) ?? 'Sem veículo', entries)
      return {
        ...result,
        costPerKmCents: safeDivide(result.expensesCents, result.distanceKm),
      }
    })
    .sort((a, b) => b.profitCents - a.profitCents)
}

// —— Consumo real (km/l) ————————————————————————————————————

export type FuelEfficiency = {
  vehicleId: string
  distanceKm: number
  liters: number
  kmPerLiter: number | null
  /** Quantos trechos entre tanques cheios entraram na conta */
  measurements: number
}

/**
 * Consumo medido entre dois tanques cheios.
 *
 * So o metodo cheio-a-cheio da numero confiavel: entre dois enchimentos
 * completos, os litros do SEGUNDO abastecimento sao exatamente o que foi
 * consumido no trecho. Somar todos os litros e dividir pelo total de km
 * pareceria mais simples e daria errado, porque o primeiro tanque ja estava
 * cheio antes do periodo comecar e o ultimo abastecimento ainda nao foi gasto.
 *
 * Abastecimento sem odometro ou sem tanque cheio fica de fora — nao da para
 * saber quanto rodou nem quanto coube.
 */
export function calculateFuelEfficiency(logs: FuelLog[]): Map<string, FuelEfficiency> {
  const byVehicle = new Map<string, FuelLog[]>()

  for (const log of logs) {
    if (!log.fullTank || log.odometerKm === undefined) continue
    const list = byVehicle.get(log.vehicleId)
    if (list) list.push(log)
    else byVehicle.set(log.vehicleId, [log])
  }

  const result = new Map<string, FuelEfficiency>()

  for (const [vehicleId, vehicleLogs] of byVehicle) {
    const ordered = [...vehicleLogs].sort((a, b) => a.odometerKm! - b.odometerKm!)

    let distanceKm = 0
    let liters = 0
    let measurements = 0

    for (let i = 1; i < ordered.length; i++) {
      const delta = ordered[i].odometerKm! - ordered[i - 1].odometerKm!
      // Odometro que anda para tras e erro de digitacao. Ignora o trecho em
      // vez de gerar consumo negativo, que contaminaria a media inteira.
      if (delta <= 0 || ordered[i].liters <= 0) continue
      distanceKm += delta
      liters += ordered[i].liters
      measurements++
    }

    result.set(vehicleId, {
      vehicleId,
      distanceKm,
      liters,
      kmPerLiter: safeDivide(distanceKm, liters),
      measurements,
    })
  }

  return result
}

export type FuelSegment = {
  fuelLogId: string
  distanceKm: number
  kmPerLiter: number | null
}

/**
 * Consumo de UM abastecimento: km rodado desde o tanque cheio anterior do
 * mesmo veiculo, dividido pelos litros DESTE abastecimento.
 *
 * Irma de `calculateFuelEfficiency`, mesma regra (cheio a cheio, ordenado por
 * odometro), mas devolve o trecho em vez do agregado do periodo inteiro — e
 * o numero que a cliente calcula na mao quando confere "esse abastecimento
 * especifico rendeu quanto", que a media de 6 meses nao responde.
 *
 * Abastecimento sem par anterior NO PERIODO CARREGADO fica de fora — mesma
 * limitacao de `calculateFuelEfficiency`. Em `FuelPage`, que carrega so o mes
 * por padrao, isso significa que o abastecimento mais antigo do mes sempre
 * fica sem consumo calculado, nao e caso raro de virada.
 */
export function calculateFuelSegments(logs: FuelLog[]): Map<string, FuelSegment> {
  const byVehicle = new Map<string, FuelLog[]>()

  for (const log of logs) {
    if (!log.fullTank || log.odometerKm === undefined) continue
    const list = byVehicle.get(log.vehicleId)
    if (list) list.push(log)
    else byVehicle.set(log.vehicleId, [log])
  }

  const result = new Map<string, FuelSegment>()

  for (const vehicleLogs of byVehicle.values()) {
    const ordered = [...vehicleLogs].sort((a, b) => a.odometerKm! - b.odometerKm!)

    for (let i = 1; i < ordered.length; i++) {
      const delta = ordered[i].odometerKm! - ordered[i - 1].odometerKm!
      if (delta <= 0 || ordered[i].liters <= 0) continue
      result.set(ordered[i].id, {
        fuelLogId: ordered[i].id,
        distanceKm: delta,
        kmPerLiter: safeDivide(delta, ordered[i].liters),
      })
    }
  }

  return result
}

/** Media de lucro por viagem (§24). null sem viagem no periodo. */
export function averageProfitPerTrip(ranked: RankedTrip[]): number | null {
  if (!ranked.length) return null
  const total = ranked.reduce((acc, e) => acc + e.result.profitCents, 0)
  return total / ranked.length
}
