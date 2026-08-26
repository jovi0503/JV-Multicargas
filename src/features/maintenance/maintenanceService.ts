import { orderBy, where } from 'firebase/firestore'
import { createRepository } from '@/firebase/repository'
import { removeWithLinkedExpense, saveWithLinkedExpense } from '@/firebase/linkedExpense'
import type { MaintenanceRecord, MaintenanceType } from '@/types'

const repo = createRepository<MaintenanceRecord>('maintenanceRecords')

export type MaintenanceInput = Omit<
  MaintenanceRecord,
  'id' | 'createdAt' | 'updatedAt' | 'expenseId'
>

export const MAINTENANCE_TYPE_LABEL: Record<MaintenanceType, string> = {
  oleo: 'Óleo',
  pneus: 'Pneus',
  freios: 'Freios',
  suspensao: 'Suspensão',
  eletrica: 'Elétrica',
  motor: 'Motor',
  revisao: 'Revisão',
  outros: 'Outros',
}

/**
 * A despesa que a manutencao gera (§19).
 *
 * `null` quando nao ha valor: manutencao em garantia ou feita pelo proprio
 * motorista e registro operacional, nao gasto. Criar despesa de R$ 0,00
 * sujaria o extrato com linhas que nao movem dinheiro.
 */
export function buildMaintenanceExpense(
  input: MaintenanceInput,
  maintenanceCategoryId: string
) {
  if (!input.amountCents) return null

  return {
    dateKey: input.dateKey,
    amountCents: input.amountCents,
    categoryId: maintenanceCategoryId,
    description: `${MAINTENANCE_TYPE_LABEL[input.type]} — ${input.description}`,
    vendorName: input.workshopName,
    vehicleId: input.vehicleId,
  }
}

export const maintenanceService = {
  list: (workspaceId: string, period: { startDateKey: string; endDateKey: string }) =>
    repo.list(
      workspaceId,
      where('dateKey', '>=', period.startDateKey),
      where('dateKey', '<=', period.endDateKey),
      orderBy('dateKey', 'desc')
    ),

  /** Alertas do painel: tudo que tem proxima revisao marcada. */
  listAll: (workspaceId: string) => repo.list(workspaceId, orderBy('dateKey', 'desc')),

  save: (
    workspaceId: string,
    input: MaintenanceInput,
    maintenanceCategoryId: string,
    existing?: MaintenanceRecord
  ) =>
    saveWithLinkedExpense({
      workspaceId,
      collectionName: 'maintenanceRecords',
      id: existing?.id,
      record: input,
      expense: buildMaintenanceExpense(input, maintenanceCategoryId),
      currentExpenseId: existing?.expenseId ?? undefined,
    }),

  remove: (workspaceId: string, id: string) =>
    removeWithLinkedExpense(workspaceId, 'maintenanceRecords', id),
}

/** §19 — manutencao vencida por data ou por odometro do veiculo. */
export function isMaintenanceDue(
  record: Pick<MaintenanceRecord, 'nextDueDateKey' | 'nextDueOdometerKm'>,
  todayKey: string,
  currentOdometerKm?: number
): boolean {
  const byDate = Boolean(record.nextDueDateKey && record.nextDueDateKey <= todayKey)
  const byKm = Boolean(
    record.nextDueOdometerKm !== undefined &&
      currentOdometerKm !== undefined &&
      currentOdometerKm >= record.nextDueOdometerKm
  )
  return byDate || byKm
}
