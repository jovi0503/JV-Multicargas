import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useWorkspace } from '@/features/workspace/useWorkspace'
import { expenseService, type ExpenseInput } from './expenseService'

type Period = { startDateKey: string; endDateKey: string }

export const expenseKey = (workspaceId: string | null, period?: Period) =>
  ['expenses', workspaceId, period?.startDateKey, period?.endDateKey] as const

export function useExpenses(period: Period) {
  const { workspaceId } = useWorkspace()

  return useQuery({
    queryKey: expenseKey(workspaceId, period),
    queryFn: () => expenseService.list(workspaceId!, period),
    enabled: Boolean(workspaceId),
  })
}

export function useTripExpenses(tripId: string | undefined) {
  const { workspaceId } = useWorkspace()

  return useQuery({
    queryKey: ['expenses', workspaceId, 'trip', tripId] as const,
    queryFn: () => expenseService.listByTrip(workspaceId!, tripId!),
    enabled: Boolean(workspaceId && tripId),
  })
}

export function useSaveExpense() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id?: string; data: ExpenseInput }) => {
      if (id) {
        await expenseService.update(workspaceId!, id, data)
        return id
      }
      return expenseService.create(workspaceId!, data)
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['expenses', workspaceId] }),
  })
}

export function useDeleteExpense() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => expenseService.remove(workspaceId!, id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['expenses', workspaceId] }),
  })
}
