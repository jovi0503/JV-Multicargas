import { orderBy } from 'firebase/firestore'
import { createRepository } from '@/firebase/repository'
import { expenseService } from '@/features/expenses/expenseService'
import type { Expense, RecurringExpense } from '@/types'

const repo = createRepository<RecurringExpense>('recurringExpenses')

export type RecurringInput = Omit<RecurringExpense, 'id' | 'createdAt' | 'updatedAt'>

export const recurringService = {
  /** Sao poucos moldes; a lista inteira sempre, e o filtro por mes e derivado. */
  list: (workspaceId: string) => repo.list(workspaceId, orderBy('dueDay', 'asc')),
  create: (workspaceId: string, data: RecurringInput) => repo.create(workspaceId, data),
  update: (workspaceId: string, id: string, data: Partial<RecurringInput>) =>
    repo.update(workspaceId, id, data),
  remove: (workspaceId: string, id: string) => repo.remove(workspaceId, id),

  /**
   * Despesas que quitaram ocorrencias do mes.
   *
   * Consulta por `sourceMonthKey`, nao por periodo de data: a competencia e o
   * que diz qual mes foi pago, e a data do dinheiro pode cair em outro mes
   * (pagamento em atraso). Igualdade em campo unico usa o indice que o
   * Firestore cria sozinho — nao precisa de composto (§51).
   */
  listPaidForMonth: (workspaceId: string, monthKey: string) =>
    expenseService.listBySourceMonth(workspaceId, monthKey),
}

/**
 * A despesa que o pagamento da ocorrencia gera.
 *
 * `dateKey` e quando o dinheiro saiu; `sourceMonthKey`, a que mes se refere.
 * As duas divergem no pagamento em atraso, e e por isso que sao dois campos.
 */
export function buildRecurringExpense({
  recurring,
  monthKey,
  dateKey,
  amountCents,
}: {
  recurring: RecurringExpense
  monthKey: string
  dateKey: string
  amountCents: number
}): Omit<Expense, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    dateKey,
    amountCents,
    categoryId: recurring.categoryId,
    description: recurring.name,
    vendorName: recurring.vendorName,
    vehicleId: recurring.vehicleId,
    notes: recurring.notes,
    sourceCollection: 'recurringExpenses',
    sourceId: recurring.id,
    sourceMonthKey: monthKey,
  }
}
