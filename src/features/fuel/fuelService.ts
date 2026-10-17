import { limit, orderBy, where } from 'firebase/firestore'
import { createRepository } from '@/firebase/repository'
import { removeWithLinkedExpense, saveWithLinkedExpense } from '@/firebase/linkedExpense'
import { safeDivide } from '@/services/financial/financialCalculations'
import type { FuelLog } from '@/types'

const repo = createRepository<FuelLog>('fuelLogs')

export type FuelLogInput = Omit<FuelLog, 'id' | 'createdAt' | 'updatedAt' | 'expenseId'>

/**
 * Preco por litro e derivado, nunca guardado (§88).
 * Devolve CENTAVOS por litro, fracionarios — R$ 6,199/L vira 619,9.
 * `null` quando nao da para dividir, e a UI mostra "—" (§27).
 */
export function pricePerLiterCents(log: Pick<FuelLog, 'liters' | 'totalAmountCents'>) {
  return safeDivide(log.totalAmountCents, log.liters)
}

/**
 * A despesa que o abastecimento gera (§18).
 *
 * O valor e exatamente `totalAmountCents` — nao ha recalculo a partir de
 * litros x preco, que introduziria centavos de diferenca entre o que o posto
 * cobrou e o que o sistema conta como gasto.
 */
export function buildFuelExpense(input: FuelLogInput, dieselCategoryId: string) {
  const liters = input.liters
  const description = input.stationName
    ? `Abastecimento — ${input.stationName}`
    : `Abastecimento — ${liters.toLocaleString('pt-BR')} L`

  return {
    dateKey: input.dateKey,
    amountCents: input.totalAmountCents,
    categoryId: dieselCategoryId,
    description,
    vendorName: input.stationName,
    tripId: input.tripId,
    vehicleId: input.vehicleId,
  }
}

export const fuelService = {
  list: (workspaceId: string, period: { startDateKey: string; endDateKey: string }) =>
    repo.list(
      workspaceId,
      where('dateKey', '>=', period.startDateKey),
      where('dateKey', '<=', period.endDateKey),
      orderBy('dateKey', 'desc')
    ),

  save: (
    workspaceId: string,
    input: FuelLogInput,
    dieselCategoryId: string,
    existing?: FuelLog
  ) =>
    saveWithLinkedExpense({
      workspaceId,
      collectionName: 'fuelLogs',
      id: existing?.id,
      record: input,
      expense: buildFuelExpense(input, dieselCategoryId),
      currentExpenseId: existing?.expenseId ?? undefined,
    }),

  /** Abastecimentos mais recentes do veiculo — indice vehicleId + dateKey. */
  listRecentByVehicle: (workspaceId: string, vehicleId: string) =>
    repo.list(
      workspaceId,
      where('vehicleId', '==', vehicleId),
      orderBy('dateKey', 'desc'),
      // ponytail: o ultimo odometro estaria fora se os 20 mais recentes vierem
      // todos sem odometro — improvavel; subir o limite se acontecer.
      limit(20)
    ),

  remove: (workspaceId: string, id: string) =>
    removeWithLinkedExpense(workspaceId, 'fuelLogs', id),
}

/**
 * Km atual do veiculo: o maior entre o digitado no cadastro e o odometro dos
 * abastecimentos. Maior, e nao "o do ultimo", porque odometro so sobe e dois
 * abastecimentos no mesmo dia nao tem ordem confiavel.
 */
export function currentOdometerKm(
  storedKm: number | undefined,
  logs: Pick<FuelLog, 'odometerKm'>[]
): number | undefined {
  const all = [storedKm, ...logs.map((log) => log.odometerKm)].filter(
    (km): km is number => km !== undefined
  )
  return all.length ? Math.max(...all) : undefined
}
