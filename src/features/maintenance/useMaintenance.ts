import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCategories } from '@/features/categories/useCategories'
import { useWorkspace } from '@/features/workspace/useWorkspace'
import { maintenanceService, type MaintenanceInput } from './maintenanceService'
import type { MaintenanceRecord } from '@/types'

type Period = { startDateKey: string; endDateKey: string }

export function useMaintenanceRecords(period: Period) {
  const { workspaceId } = useWorkspace()

  return useQuery({
    queryKey: ['maintenance', workspaceId, period.startDateKey, period.endDateKey] as const,
    queryFn: () => maintenanceService.list(workspaceId!, period),
    enabled: Boolean(workspaceId),
  })
}

/** Alertas do painel precisam de tudo, nao so do periodo visível. */
export function useAllMaintenance() {
  const { workspaceId } = useWorkspace()

  return useQuery({
    queryKey: ['maintenance', workspaceId, 'all'] as const,
    queryFn: () => maintenanceService.listAll(workspaceId!),
    enabled: Boolean(workspaceId),
  })
}

export function useMaintenanceCategoryId(): string | undefined {
  const { data } = useCategories()
  return data?.find((category) => category.slug === 'manutencao')?.id
}

export function useSaveMaintenance() {
  const { workspaceId } = useWorkspace()
  const categoryId = useMaintenanceCategoryId()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      input,
      existing,
    }: {
      input: MaintenanceInput
      existing?: MaintenanceRecord
    }) => {
      if (!categoryId) throw new Error('categoria-manutencao-ausente')
      return maintenanceService.save(workspaceId!, input, categoryId, existing)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance', workspaceId] })
      queryClient.invalidateQueries({ queryKey: ['expenses', workspaceId] })
    },
  })
}

export function useDeleteMaintenance() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => maintenanceService.remove(workspaceId!, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance', workspaceId] })
      queryClient.invalidateQueries({ queryKey: ['expenses', workspaceId] })
    },
  })
}
