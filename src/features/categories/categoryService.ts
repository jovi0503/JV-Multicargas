import { orderBy } from 'firebase/firestore'
import { createRepository } from '@/firebase/repository'
import type { ExpenseCategory } from '@/types'

const repo = createRepository<ExpenseCategory>('expenseCategories')

export type CategoryInput = Omit<ExpenseCategory, 'id' | 'createdAt' | 'updatedAt'>

/**
 * Slug so identifica a categoria para humanos e para o seed; a chave e o id do
 * documento. Colisao de slug entre categorias criadas pelo usuario nao quebra
 * nada, entao nao vale um indice unico para impedir.
 */
export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove acentos separados pelo NFD
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export const categoryService = {
  list: (workspaceId: string) => repo.list(workspaceId, orderBy('name')),
  create: (workspaceId: string, data: CategoryInput) => repo.create(workspaceId, data),
  update: (workspaceId: string, id: string, data: Partial<CategoryInput>) =>
    repo.update(workspaceId, id, data),
  remove: (workspaceId: string, id: string) => repo.remove(workspaceId, id),
}
