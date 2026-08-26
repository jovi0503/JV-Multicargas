import { orderBy } from 'firebase/firestore'
import { createRepository } from '@/firebase/repository'
import type { Driver } from '@/types'

const repo = createRepository<Driver>('drivers')

export type DriverInput = Omit<Driver, 'id' | 'createdAt' | 'updatedAt'>

export const driverService = {
  list: (workspaceId: string) => repo.list(workspaceId, orderBy('name')),
  get: (workspaceId: string, id: string) => repo.get(workspaceId, id),
  create: (workspaceId: string, data: DriverInput) => repo.create(workspaceId, data),
  update: (workspaceId: string, id: string, data: Partial<DriverInput>) =>
    repo.update(workspaceId, id, data),
  remove: (workspaceId: string, id: string) => repo.remove(workspaceId, id),
}
