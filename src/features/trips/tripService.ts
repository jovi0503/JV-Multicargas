import { orderBy, where } from 'firebase/firestore'
import { createRepository } from '@/firebase/repository'
import type { Trip } from '@/types'

const repo = createRepository<Trip>('trips')

export type TripInput = Omit<Trip, 'id' | 'createdAt' | 'updatedAt'>

export const tripService = {
  /** Viagem pertence ao periodo pela data de INICIO — mesma regra do resumo (§30). */
  list: (workspaceId: string, period: { startDateKey: string; endDateKey: string }) =>
    repo.list(
      workspaceId,
      where('startDateKey', '>=', period.startDateKey),
      where('startDateKey', '<=', period.endDateKey),
      orderBy('startDateKey', 'desc')
    ),
  listAll: (workspaceId: string) => repo.list(workspaceId, orderBy('startDateKey', 'desc')),
  get: (workspaceId: string, id: string) => repo.get(workspaceId, id),
  create: (workspaceId: string, data: TripInput) => repo.create(workspaceId, data),
  update: (workspaceId: string, id: string, data: Partial<TripInput>) =>
    repo.update(workspaceId, id, data),
  remove: (workspaceId: string, id: string) => repo.remove(workspaceId, id),
}

/**
 * Codigo visivel da viagem (V-0001).
 *
 * ponytail: sequencial derivado da contagem atual, calculado no cliente. Duas
 * viagens criadas no mesmo instante ganhariam o mesmo codigo — aceitavel porque
 * o codigo e so rotulo, a chave e o id do documento. Se virar frota com varias
 * pessoas lancando junto, trocar por contador transacional no Firestore.
 */
export function nextTripCode(existing: Trip[]): string {
  const highest = existing.reduce((max, trip) => {
    const parsed = Number(trip.code?.replace(/\D/g, ''))
    return Number.isFinite(parsed) && parsed > max ? parsed : max
  }, 0)
  return `V-${String(highest + 1).padStart(4, '0')}`
}
