/**
 * Hooks de veiculos — §86.
 * Este arquivo é o molde: motoristas, clientes e categorias repetem a forma.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useWorkspace } from '@/features/workspace/useWorkspace'
import { vehicleService, type VehicleInput } from './vehicleService'
import type { Vehicle } from '@/types'

export const vehicleKey = (workspaceId: string | null) => ['vehicles', workspaceId] as const

export function useVehicles() {
  const { workspaceId } = useWorkspace()

  return useQuery({
    queryKey: vehicleKey(workspaceId),
    // enabled abaixo garante que workspaceId existe quando isto roda.
    queryFn: () => vehicleService.list(workspaceId!),
    enabled: Boolean(workspaceId),
  })
}

/**
 * Criar e editar na mesma mutation: o formulario e o mesmo, o tratamento de
 * erro e o mesmo e a invalidacao e a mesma. Dois hooks so duplicariam isso.
 */
export function useSaveVehicle() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id?: string; data: VehicleInput }) => {
      if (id) {
        await vehicleService.update(workspaceId!, id, data)
        return id
      }
      return vehicleService.create(workspaceId!, data)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: vehicleKey(workspaceId) }),
  })
}

export function useDeleteVehicle() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => vehicleService.remove(workspaceId!, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: vehicleKey(workspaceId) }),
  })
}

/** Mapa id -> veiculo, para tabelas que precisam do nome a partir do id. */
export function useVehicleMap(): Map<string, Vehicle> {
  const { data } = useVehicles()
  return new Map((data ?? []).map((vehicle) => [vehicle.id, vehicle]))
}
