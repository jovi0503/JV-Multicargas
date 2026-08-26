import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useWorkspace } from '@/features/workspace/useWorkspace'
import { expenseService } from '@/features/expenses/expenseService'
import { recurringService, buildRecurringExpense, type RecurringInput } from './recurringService'
import type { RecurringExpense } from '@/types'

export function useRecurringExpenses() {
  const { workspaceId } = useWorkspace()

  return useQuery({
    queryKey: ['recurringExpenses', workspaceId] as const,
    queryFn: () => recurringService.list(workspaceId!),
    enabled: Boolean(workspaceId),
  })
}

/** Despesas que ja quitaram ocorrencias do mes de competencia informado. */
export function usePaidRecurring(monthKey: string) {
  const { workspaceId } = useWorkspace()

  return useQuery({
    queryKey: ['recurringPaid', workspaceId, monthKey] as const,
    queryFn: () => recurringService.listPaidForMonth(workspaceId!, monthKey),
    enabled: Boolean(workspaceId),
  })
}

export function useSaveRecurring() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id?: string; data: RecurringInput }) =>
      id
        ? recurringService.update(workspaceId!, id, data).then(() => id)
        : recurringService.create(workspaceId!, data),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['recurringExpenses', workspaceId] }),
  })
}

export function useDeleteRecurring() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => recurringService.remove(workspaceId!, id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['recurringExpenses', workspaceId] }),
  })
}

/**
 * Quita a ocorrencia do mes criando a despesa.
 *
 * Nao existe campo "pago" em lugar nenhum: quem responde se o mes foi quitado
 * e a existencia desta despesa. Uma flag separada seria a segunda fonte de
 * verdade que diverge no primeiro estorno (§88).
 */
export function usePayRecurring() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      recurring,
      monthKey,
      dateKey,
      amountCents,
    }: {
      recurring: RecurringExpense
      monthKey: string
      dateKey: string
      amountCents: number
    }) =>
      expenseService.create(
        workspaceId!,
        buildRecurringExpense({ recurring, monthKey, dateKey, amountCents })
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurringPaid', workspaceId] })
      queryClient.invalidateQueries({ queryKey: ['expenses', workspaceId] })
    },
  })
}

/** Desfaz o pagamento apagando a despesa — a ocorrencia volta a ficar em aberto. */
export function useUndoPayRecurring() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (expenseId: string) => expenseService.remove(workspaceId!, expenseId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recurringPaid', workspaceId] })
      queryClient.invalidateQueries({ queryKey: ['expenses', workspaceId] })
    },
  })
}
