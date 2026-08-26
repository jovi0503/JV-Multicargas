import { orderBy, where } from 'firebase/firestore'
import { createRepository } from '@/firebase/repository'
import type { Expense } from '@/types'

const repo = createRepository<Expense>('expenses')

export type ExpenseInput = Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>

export const expenseService = {
  list: (workspaceId: string, period: { startDateKey: string; endDateKey: string }) =>
    repo.list(
      workspaceId,
      where('dateKey', '>=', period.startDateKey),
      where('dateKey', '<=', period.endDateKey),
      orderBy('dateKey', 'desc')
    ),
  /**
   * So o filtro de igualdade, sem orderBy: assim a consulta usa o indice de
   * campo unico que o Firestore cria sozinho. Somar um orderBy exigiria um
   * indice composto (tripId ASC, dateKey DESC) — e sem ele a consulta falha
   * com failed-precondition. A ordenacao acontece na tela; uma viagem tem
   * poucos lancamentos.
   */
  listByTrip: (workspaceId: string, tripId: string) =>
    repo.list(workspaceId, where('tripId', '==', tripId)),

  /**
   * Despesas fixas quitadas de um mes de competencia ("2026-09").
   *
   * Consulta por `sourceMonthKey` e nao por periodo de data porque as duas
   * divergem: o financiamento de setembro pago em 2 de outubro tem dateKey em
   * outubro. Igualdade em campo unico dispensa indice composto (§51).
   */
  listBySourceMonth: (workspaceId: string, monthKey: string) =>
    repo.list(workspaceId, where('sourceMonthKey', '==', monthKey)),
  get: (workspaceId: string, id: string) => repo.get(workspaceId, id),
  create: (workspaceId: string, data: ExpenseInput) => repo.create(workspaceId, data),
  update: (workspaceId: string, id: string, data: Partial<ExpenseInput>) =>
    repo.update(workspaceId, id, data),
  remove: (workspaceId: string, id: string) => repo.remove(workspaceId, id),
}
