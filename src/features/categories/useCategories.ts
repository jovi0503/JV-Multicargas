import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useWorkspace } from '@/features/workspace/useWorkspace'
import { categoryService, type CategoryInput } from './categoryService'
import type { ExpenseCategory } from '@/types'

export const categoryKey = (workspaceId: string | null) =>
  ['expenseCategories', workspaceId] as const

export function useCategories() {
  const { workspaceId } = useWorkspace()

  return useQuery({
    queryKey: categoryKey(workspaceId),
    queryFn: () => categoryService.list(workspaceId!),
    enabled: Boolean(workspaceId),
  })
}

export function useSaveCategory() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id?: string; data: CategoryInput }) => {
      if (id) {
        await categoryService.update(workspaceId!, id, data)
        return id
      }
      return categoryService.create(workspaceId!, data)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: categoryKey(workspaceId) }),
  })
}

export function useDeleteCategory() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => categoryService.remove(workspaceId!, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: categoryKey(workspaceId) }),
  })
}

/**
 * O resumo financeiro classifica cada despesa pelo `kind` da categoria (§26).
 * Este mapa e o que a camada de calculo consome.
 */
export function useCategoryMap(): Map<string, ExpenseCategory> {
  const { data } = useCategories()
  return new Map((data ?? []).map((category) => [category.id, category]))
}
