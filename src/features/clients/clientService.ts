import { orderBy } from 'firebase/firestore'
import { createRepository } from '@/firebase/repository'
import type { Client } from '@/types'

const repo = createRepository<Client>('clients')

export type ClientInput = Omit<Client, 'id' | 'createdAt' | 'updatedAt'>

export const clientService = {
  list: (workspaceId: string) => repo.list(workspaceId, orderBy('name')),
  get: (workspaceId: string, id: string) => repo.get(workspaceId, id),
  create: (workspaceId: string, data: ClientInput) => repo.create(workspaceId, data),
  update: (workspaceId: string, id: string, data: Partial<ClientInput>) =>
    repo.update(workspaceId, id, data),
  remove: (workspaceId: string, id: string) => repo.remove(workspaceId, id),
}
