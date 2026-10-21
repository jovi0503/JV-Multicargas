/**
 * Duplicar viagem.
 *
 * O cliente roda a mesma rota vários dias por semana com o mesmo frete e a
 * mesma diária de motorista. O valor de duplicar não está em copiar a rota —
 * está em não redigitar o dinheiro. Por isso a cópia leva junto as receitas e
 * despesas vinculadas, não só a viagem.
 *
 * A cópia sempre nasce na data de hoje: duplicar é "fazer de novo", não
 * "corrigir o passado".
 */
import { addDaysToKey, countDaysInclusive } from '@/lib/date'
import type { Expense, Revenue, Trip } from '@/types'
import type { ExpenseInput } from '@/features/expenses/expenseService'
import type { RevenueInput } from '@/features/revenues/revenueService'
import type { TripInput } from './tripService'

/**
 * Despesa que nasceu de um abastecimento ou manutenção NÃO se copia.
 *
 * Ela representa um evento real daquele dia — o caminhão encostou no posto.
 * Copiá-la fabricaria um diesel que ninguém abasteceu, e o `sourceId` copiado
 * faria dois lançamentos apontarem para o mesmo abastecimento, quebrando o
 * vínculo que a tela de abastecimentos usa para editar e excluir (§18).
 */
export function isCopyableExpense(expense: Expense): boolean {
  return !expense.sourceCollection
}

export function duplicateTrip(trip: Trip, code: string, startDateKey: string): TripInput {
  return {
    code,
    name: trip.name,
    startDateKey,
    // Preserva a duração: uma viagem de três dias duplicada continua de três.
    endDateKey: trip.endDateKey
      ? addDaysToKey(
          startDateKey,
          countDaysInclusive(trip.startDateKey, trip.endDateKey) - 1
        )
      : undefined,
    origin: trip.origin,
    destination: trip.destination,
    routeLabel: trip.routeLabel,
    clientId: trip.clientId,
    vehicleId: trip.vehicleId,
    driverId: trip.driverId,
    distanceKm: trip.distanceKm,
    workedHours: trip.workedHours,
    weightTons: trip.weightTons,
    status: trip.status,
    notes: trip.notes,
  }
}

export function duplicateRevenue(
  revenue: Revenue,
  tripId: string,
  dateKey: string
): RevenueInput {
  return {
    dateKey,
    amountCents: revenue.amountCents,
    description: revenue.description,
    clientId: revenue.clientId,
    tripId,
    vehicleId: revenue.vehicleId,
    status: revenue.status,
    // Manter a data de recebimento da origem colocaria o dinheiro entrando
    // semanas antes da viagem que o gerou.
    receivedAtKey: revenue.status === 'received' ? dateKey : undefined,
  }
}

export function duplicateExpense(
  expense: Expense,
  tripId: string,
  dateKey: string
): ExpenseInput {
  return {
    dateKey,
    amountCents: expense.amountCents,
    categoryId: expense.categoryId,
    description: expense.description,
    vendorName: expense.vendorName,
    tripId,
    vehicleId: expense.vehicleId,
    driverId: expense.driverId,
    notes: expense.notes,
    // sourceCollection/sourceId ficam de fora de propósito — ver isCopyableExpense.
  }
}
