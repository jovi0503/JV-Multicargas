import { doc, orderBy, serverTimestamp, where, writeBatch } from 'firebase/firestore'
import { db } from '@/firebase/config'
import { createRepository, FirestoreUnavailableError } from '@/firebase/repository'
import type { Revenue } from '@/types'

const repo = createRepository<Revenue>('revenues')

export type RevenueInput = Omit<Revenue, 'id' | 'createdAt' | 'updatedAt'>

export const revenueService = {
  /**
   * Range e ordenacao no mesmo campo (`dateKey`), entao o Firestore resolve
   * com o indice de campo unico — nao precisa de composto (§51). Filtro por
   * veiculo/cliente fica no cliente, sobre o periodo ja carregado (§47).
   */
  list: (workspaceId: string, period: { startDateKey: string; endDateKey: string }) =>
    repo.list(
      workspaceId,
      where('dateKey', '>=', period.startDateKey),
      where('dateKey', '<=', period.endDateKey),
      orderBy('dateKey', 'desc')
    ),
  /**
   * So o filtro de igualdade, sem orderBy: assim a consulta usa o indice de
   * campo unico que o Firestore cria sozinho. Somar um orderBy exigiria um
   * indice composto (tripId ASC, dateKey DESC) — e sem ele a consulta falha
   * com failed-precondition. A ordenacao acontece na tela; uma viagem tem
   * poucos lancamentos.
   */
  listByTrip: (workspaceId: string, tripId: string) =>
    repo.list(workspaceId, where('tripId', '==', tripId)),
  get: (workspaceId: string, id: string) => repo.get(workspaceId, id),
  create: (workspaceId: string, data: RevenueInput) => repo.create(workspaceId, data),
  update: (workspaceId: string, id: string, data: Partial<RevenueInput>) =>
    repo.update(workspaceId, id, data),
  remove: (workspaceId: string, id: string) => repo.remove(workspaceId, id),

  /**
   * Marca varias receitas como recebidas numa escrita so: ou todas viram, ou
   * nenhuma — nao sobra frete metade recebido de uma mesma viagem.
   */
  markReceived: async (workspaceId: string, ids: string[], receivedAtKey: string) => {
    if (!db) throw new FirestoreUnavailableError()
    const batch = writeBatch(db)
    for (const id of ids) {
      batch.update(doc(db, 'workspaces', workspaceId, 'revenues', id), {
        status: 'received',
        receivedAtKey,
        updatedAt: serverTimestamp(),
      })
    }
    await batch.commit()
  },
}
