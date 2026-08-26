/**
 * Registro operacional + despesa vinculada, em uma escrita atomica.
 *
 * Abastecimento e manutencao NAO sao dinheiro proprio: o dinheiro deles mora
 * numa despesa, apontada por `expenseId` (§18, §45). Isso e o que impede o
 * mesmo gasto de ser contado duas vezes — no extrato e no resumo aparece a
 * despesa, e o registro operacional guarda so o que e operacional (litros,
 * odometro, oficina).
 *
 * As duas escritas vao no mesmo `writeBatch` de proposito. Se fossem
 * sequenciais, uma falha no meio deixaria abastecimento sem despesa (gasto
 * sumido do lucro) ou despesa orfa (gasto sem origem). Nenhum dos dois estados
 * e recuperavel sozinho.
 */
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore'
import { db } from './config'
import { FirestoreUnavailableError } from './repository'

function requireDb() {
  if (!db) throw new FirestoreUnavailableError()
  return db
}

function stripUndefined(data: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined))
}

export type LinkedWrite = {
  workspaceId: string
  collectionName: 'fuelLogs' | 'maintenanceRecords'
  /** undefined = criando */
  id?: string
  record: Record<string, unknown>
  /**
   * Dados da despesa. `null` quando o registro nao envolve dinheiro — uma
   * manutencao em garantia, por exemplo. Nesse caso a despesa existente
   * (se houver) e apagada.
   */
  expense: Record<string, unknown> | null
  /** expenseId atual, quando editando */
  currentExpenseId?: string
}

export async function saveWithLinkedExpense({
  workspaceId,
  collectionName,
  id,
  record,
  expense,
  currentExpenseId,
}: LinkedWrite): Promise<string> {
  const database = requireDb()
  const base = collection(database, 'workspaces', workspaceId, collectionName)
  const expenses = collection(database, 'workspaces', workspaceId, 'expenses')

  const recordRef = id ? doc(base, id) : doc(base)
  const batch = writeBatch(database)
  const now = serverTimestamp()

  let expenseId: string | undefined = currentExpenseId

  if (expense) {
    const expenseRef = currentExpenseId ? doc(expenses, currentExpenseId) : doc(expenses)
    expenseId = expenseRef.id
    batch.set(
      expenseRef,
      {
        ...stripUndefined(expense),
        // De onde a despesa veio. Sem isto, editar o abastecimento e mexer na
        // despesa a mao viram dois caminhos que se sobrescrevem em silencio.
        sourceCollection: collectionName,
        sourceId: recordRef.id,
        ...(currentExpenseId ? {} : { createdAt: now }),
        updatedAt: now,
      },
      { merge: Boolean(currentExpenseId) }
    )
  } else if (currentExpenseId) {
    batch.delete(doc(expenses, currentExpenseId))
    expenseId = undefined
  }

  batch.set(
    recordRef,
    {
      ...stripUndefined(record),
      expenseId: expenseId ?? null,
      ...(id ? {} : { createdAt: now }),
      updatedAt: now,
    },
    { merge: Boolean(id) }
  )

  await batch.commit()
  return recordRef.id
}

export async function removeWithLinkedExpense(
  workspaceId: string,
  collectionName: LinkedWrite['collectionName'],
  id: string
): Promise<void> {
  const database = requireDb()
  const recordRef = doc(database, 'workspaces', workspaceId, collectionName, id)

  // Le antes de apagar para descobrir a despesa vinculada: sem isso ela ficaria
  // no extrato para sempre, sem nada que explicasse a origem.
  const snapshot = await getDoc(recordRef)
  const expenseId = snapshot.data()?.expenseId as string | null | undefined

  if (!expenseId) {
    await deleteDoc(recordRef)
    return
  }

  const batch = writeBatch(database)
  batch.delete(recordRef)
  batch.delete(doc(database, 'workspaces', workspaceId, 'expenses', expenseId))
  await batch.commit()
}
