/**
 * Acesso a dados de veiculos — §85.
 * A UI nao conhece Firestore; ela para nos hooks, que param aqui.
 */
import { orderBy } from 'firebase/firestore'
import { createRepository } from '@/firebase/repository'
import type { Vehicle } from '@/types'

const repo = createRepository<Vehicle>('vehicles')

export type VehicleInput = Omit<Vehicle, 'id' | 'createdAt' | 'updatedAt'>

export const vehicleService = {
  list: (workspaceId: string) => repo.list(workspaceId, orderBy('name')),
  get: (workspaceId: string, id: string) => repo.get(workspaceId, id),
  create: (workspaceId: string, data: VehicleInput) => repo.create(workspaceId, data),
  update: (workspaceId: string, id: string, data: Partial<VehicleInput>) =>
    repo.update(workspaceId, id, data),
  remove: (workspaceId: string, id: string) => repo.remove(workspaceId, id),
}
