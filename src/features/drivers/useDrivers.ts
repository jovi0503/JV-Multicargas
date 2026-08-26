import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useWorkspace } from '@/features/workspace/useWorkspace'
import { driverService, type DriverInput } from './driverService'

export const driverKey = (workspaceId: string | null) => ['drivers', workspaceId] as const

export function useDrivers() {
  const { workspaceId } = useWorkspace()

  return useQuery({
    queryKey: driverKey(workspaceId),
    queryFn: () => driverService.list(workspaceId!),
    enabled: Boolean(workspaceId),
  })
}

export function useSaveDriver() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id?: string; data: DriverInput }) => {
      if (id) {
        await driverService.update(workspaceId!, id, data)
        return id
      }
      return driverService.create(workspaceId!, data)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: driverKey(workspaceId) }),
  })
}

export function useDeleteDriver() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => driverService.remove(workspaceId!, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: driverKey(workspaceId) }),
  })
}
