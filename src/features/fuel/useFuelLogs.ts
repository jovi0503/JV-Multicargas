import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCategories } from '@/features/categories/useCategories'
import { useWorkspace } from '@/features/workspace/useWorkspace'
import { fuelService, type FuelLogInput } from './fuelService'
import type { FuelLog } from '@/types'

type Period = { startDateKey: string; endDateKey: string }

export function useFuelLogs(period: Period) {
  const { workspaceId } = useWorkspace()

  return useQuery({
    queryKey: ['fuelLogs', workspaceId, period.startDateKey, period.endDateKey] as const,
    queryFn: () => fuelService.list(workspaceId!, period),
    enabled: Boolean(workspaceId),
  })
}

/**
 * A categoria Diesel e quem recebe o gasto (§18). E buscada pelo slug porque
 * o usuario pode renomear "Diesel" para "Combustivel" — o nome muda, o slug
 * nao. Se alguem apagar a categoria, o formulario avisa em vez de gravar o
 * abastecimento sem despesa.
 */
export function useDieselCategoryId(): string | undefined {
  const { data } = useCategories()
  return data?.find((category) => category.slug === 'diesel')?.id
}

export function useSaveFuelLog() {
  const { workspaceId } = useWorkspace()
  const dieselCategoryId = useDieselCategoryId()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ input, existing }: { input: FuelLogInput; existing?: FuelLog }) => {
      if (!dieselCategoryId) {
        throw new Error('categoria-diesel-ausente')
      }
      return fuelService.save(workspaceId!, input, dieselCategoryId, existing)
    },
    // A despesa muda junto, entao o extrato, as despesas e o painel precisam
    // recarregar — senao o gasto aparece no abastecimento e some do lucro.
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fuelLogs', workspaceId] })
      queryClient.invalidateQueries({ queryKey: ['expenses', workspaceId] })
      // km atual do veiculo deriva do odometro do abastecimento
      queryClient.invalidateQueries({ queryKey: ['vehicles', workspaceId] })
    },
  })
}

export function useDeleteFuelLog() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => fuelService.remove(workspaceId!, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fuelLogs', workspaceId] })
      queryClient.invalidateQueries({ queryKey: ['expenses', workspaceId] })
      // km atual do veiculo deriva do odometro do abastecimento
      queryClient.invalidateQueries({ queryKey: ['vehicles', workspaceId] })
    },
  })
}
