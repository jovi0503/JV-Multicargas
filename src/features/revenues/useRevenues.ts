import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useWorkspace } from '@/features/workspace/useWorkspace'
import { revenueService, type RevenueInput } from './revenueService'

type Period = { startDateKey: string; endDateKey: string }

export const revenueKey = (workspaceId: string | null, period?: Period) =>
  ['revenues', workspaceId, period?.startDateKey, period?.endDateKey] as const

export function useRevenues(period: Period) {
  const { workspaceId } = useWorkspace()

  return useQuery({
    queryKey: revenueKey(workspaceId, period),
    queryFn: () => revenueService.list(workspaceId!, period),
    enabled: Boolean(workspaceId),
  })
}

export function useTripRevenues(tripId: string | undefined) {
  const { workspaceId } = useWorkspace()

  return useQuery({
    queryKey: ['revenues', workspaceId, 'trip', tripId] as const,
    queryFn: () => revenueService.listByTrip(workspaceId!, tripId!),
    enabled: Boolean(workspaceId && tripId),
  })
}

export function useSaveRevenue() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id?: string; data: RevenueInput }) => {
      if (id) {
        await revenueService.update(workspaceId!, id, data)
        return id
      }
      return revenueService.create(workspaceId!, data)
    },
    // Prefixo sem periodo: invalida a lista de qualquer mes, porque uma
    // receita pode ser movida de data e sumir do periodo em que foi editada.
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['revenues', workspaceId] }),
  })
}

export function useDeleteRevenue() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => revenueService.remove(workspaceId!, id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['revenues', workspaceId] }),
  })
}
