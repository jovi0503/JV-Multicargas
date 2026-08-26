import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useWorkspace } from '@/features/workspace/useWorkspace'
import { clientService, type ClientInput } from './clientService'

export const clientKey = (workspaceId: string | null) => ['clients', workspaceId] as const

export function useClients() {
  const { workspaceId } = useWorkspace()

  return useQuery({
    queryKey: clientKey(workspaceId),
    queryFn: () => clientService.list(workspaceId!),
    enabled: Boolean(workspaceId),
  })
}

export function useSaveClient() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id?: string; data: ClientInput }) => {
      if (id) {
        await clientService.update(workspaceId!, id, data)
        return id
      }
      return clientService.create(workspaceId!, data)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: clientKey(workspaceId) }),
  })
}

export function useDeleteClient() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => clientService.remove(workspaceId!, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: clientKey(workspaceId) }),
  })
}
