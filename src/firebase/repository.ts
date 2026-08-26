/**
 * CRUD generico sobre as subcolecoes do workspace — §36, §85.
 *
 * Existe porque sao nove colecoes com exatamente a mesma forma
 * (vehicles, drivers, clients, trips, revenues, expenses, expenseCategories,
 * fuelLogs, maintenanceRecords). Escrever list/get/create/update/remove nove
 * vezes garante que as nove divirjam.
 *
 * A UI nunca importa este arquivo: ela fala com os hooks, que falam com o
 * service da feature, que usa isto.
 */
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  Timestamp,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore'
import { db } from './config'

export class FirestoreUnavailableError extends Error {
  constructor() {
    super('Firebase não está configurado.')
    this.name = 'FirestoreUnavailableError'
  }
}

function requireDb() {
  if (!db) throw new FirestoreUnavailableError()
  return db
}

/**
 * Firestore rejeita `undefined` com erro de runtime, e todo campo opcional
 * do formulario chega como undefined quando o usuario nao preenche. Remover
 * na borda evita espalhar `?? null` por todo formulario.
 */
function stripUndefined<T extends Record<string, unknown>>(data: T): Record<string, unknown> {
  return Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined))
}

/**
 * Em `update`, `undefined` significa "usuário limpou o campo" (ex.: trocou
 * motorista por "Nenhum"), não "não mexeu nele" — quem quer isso último
 * simplesmente omite a chave do objeto. `updateDoc` só sobrescreve as chaves
 * presentes, então remover a chave (como o `stripUndefined` faz) faz o valor
 * antigo sobreviver no Firestore; `deleteField()` é o jeito de apagar mesmo.
 */
function undefinedToDeleteField<T extends Record<string, unknown>>(
  data: T
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(data).map(([k, v]) => [k, v === undefined ? deleteField() : v])
  )
}

/** Timestamp do Firestore -> Date, para o dominio nao conhecer tipo de banco. */
function decode<T>(snapshot: QueryDocumentSnapshot): T {
  const data = snapshot.data()
  const decoded: Record<string, unknown> = { id: snapshot.id }

  for (const [key, value] of Object.entries(data)) {
    decoded[key] = value instanceof Timestamp ? value.toDate() : value
  }

  return decoded as T
}

export type Repository<T extends { id: string }> = {
  list: (workspaceId: string, ...constraints: QueryConstraint[]) => Promise<T[]>
  get: (workspaceId: string, id: string) => Promise<T | null>
  create: (workspaceId: string, data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>) => Promise<string>
  update: (workspaceId: string, id: string, data: Partial<T>) => Promise<void>
  remove: (workspaceId: string, id: string) => Promise<void>
}

export function createRepository<T extends { id: string }>(
  collectionName: string
): Repository<T> {
  const ref = (workspaceId: string) =>
    collection(requireDb(), 'workspaces', workspaceId, collectionName)

  return {
    async list(workspaceId, ...constraints) {
      const snapshot = await getDocs(query(ref(workspaceId), ...constraints))
      return snapshot.docs.map((d) => decode<T>(d))
    },

    async get(workspaceId, id) {
      const snapshot = await getDoc(doc(ref(workspaceId), id))
      if (!snapshot.exists()) return null
      return decode<T>(snapshot as QueryDocumentSnapshot)
    },

    async create(workspaceId, data) {
      // Id gerado no cliente para poder devolver antes do round-trip.
      const target = doc(ref(workspaceId))
      await setDoc(target, {
        ...stripUndefined(data as Record<string, unknown>),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
      return target.id
    },

    async update(workspaceId, id, data) {
      const { id: _ignored, createdAt: _created, ...rest } = data as Record<string, unknown> & {
        id?: string
        createdAt?: unknown
      }
      await updateDoc(doc(ref(workspaceId), id), {
        ...undefinedToDeleteField(rest),
        updatedAt: serverTimestamp(),
      })
    },

    async remove(workspaceId, id) {
      await deleteDoc(doc(ref(workspaceId), id))
    },
  }
}

/** Cria com id conhecido — usado por categorias, cujo id e o slug. */
export async function createWithId(
  workspaceId: string,
  collectionName: string,
  id: string,
  data: Record<string, unknown>
) {
  await setDoc(doc(requireDb(), 'workspaces', workspaceId, collectionName, id), {
    ...stripUndefined(data),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}
