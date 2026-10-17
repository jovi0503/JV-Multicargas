/**
 * Acesso a dados de veiculos — §85.
 * A UI nao conhece Firestore; ela para nos hooks, que param aqui.
 */
import { orderBy } from 'firebase/firestore'
import { createRepository } from '@/firebase/repository'
import { currentOdometerKm, fuelService } from '@/features/fuel/fuelService'
import type { Vehicle } from '@/types'

const repo = createRepository<Vehicle>('vehicles')

export type VehicleInput = Omit<Vehicle, 'id' | 'createdAt' | 'updatedAt'>

export const vehicleService = {
  /**
   * O km atual vem dos abastecimentos, nao so do cadastro: assim ele se mantem
   * em dia sozinho, e o alerta de revisao por km (§19) usa o mesmo numero.
   */
  list: async (workspaceId: string) => {
    const vehicles = await repo.list(workspaceId, orderBy('name'))
    return Promise.all(
      vehicles.map(async (vehicle) => ({
        ...vehicle,
        currentOdometerKm: currentOdometerKm(
          vehicle.currentOdometerKm,
          await fuelService.listRecentByVehicle(workspaceId, vehicle.id)
        ),
      }))
    )
  },
  get: (workspaceId: string, id: string) => repo.get(workspaceId, id),
  create: (workspaceId: string, data: VehicleInput) => repo.create(workspaceId, data),
  update: (workspaceId: string, id: string, data: Partial<VehicleInput>) =>
    repo.update(workspaceId, id, data),
  remove: (workspaceId: string, id: string) => repo.remove(workspaceId, id),
}
