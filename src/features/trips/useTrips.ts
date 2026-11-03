import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useWorkspace } from '@/features/workspace/useWorkspace'
import { expenseService } from '@/features/expenses/expenseService'
import { revenueService } from '@/features/revenues/revenueService'
import {
  duplicateExpense,
  duplicateRevenue,
  duplicateTrip,
  isCopyableExpense,
} from './tripDuplication'
import { tripService, type TripInput } from './tripService'
import { settleRevenuesOnCompletion } from './tripSettlement'
import { toDateKey } from '@/lib/date'
import type { Trip } from '@/types'

type Period = { startDateKey: string; endDateKey: string }

export const tripKey = (workspaceId: string | null, period?: Period) =>
  ['trips', workspaceId, period?.startDateKey, period?.endDateKey] as const

export function useTrips(period: Period) {
  const { workspaceId } = useWorkspace()

  return useQuery({
    queryKey: tripKey(workspaceId, period),
    queryFn: () => tripService.list(workspaceId!, period),
    enabled: Boolean(workspaceId),
  })
}

/** Lista completa — usada pelos seletores de viagem em receita e despesa. */
export function useAllTrips() {
  const { workspaceId } = useWorkspace()

  return useQuery({
    queryKey: ['trips', workspaceId, 'all'] as const,
    queryFn: () => tripService.listAll(workspaceId!),
    enabled: Boolean(workspaceId),
  })
}

export function useTrip(id: string | undefined) {
  const { workspaceId } = useWorkspace()

  return useQuery({
    queryKey: ['trip', workspaceId, id] as const,
    queryFn: () => tripService.get(workspaceId!, id!),
    enabled: Boolean(workspaceId && id),
  })
}

export function useSaveTrip() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id?: string; data: TripInput }) => {
      if (id) {
        await settleRevenuesOnCompletion(workspaceId!, id, data.status, toDateKey(new Date()))
        await tripService.update(workspaceId!, id, data)
        return id
      }
      return tripService.create(workspaceId!, data)
    },
    onSuccess: (_id, variables) => {
      queryClient.invalidateQueries({ queryKey: ['trips', workspaceId] })
      // Concluir a viagem pode ter recebido o frete: sem isto a receita
      // continuaria "pendente" na tela ate o cache de 5 min expirar.
      queryClient.invalidateQueries({ queryKey: ['revenues', workspaceId] })
      if (variables.id) {
        queryClient.invalidateQueries({ queryKey: ['trip', workspaceId, variables.id] })
      }
    },
  })
}

/**
 * Duplica a viagem e os lançamentos dela para uma nova data.
 *
 * A viagem é criada ANTES das cópias porque elas precisam do id novo em
 * `tripId`. Se a criação de algum lançamento falhar, a viagem duplicada fica
 * de pé com o que já foi copiado — melhor que o contrário, porque o que ficou
 * faltando aparece na tela da viagem e dá para lançar na mão.
 */
export function useDuplicateTrip() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      trip,
      code,
      dateKey,
    }: {
      trip: Trip
      code: string
      dateKey: string
    }) => {
      const [revenues, expenses] = await Promise.all([
        revenueService.listByTrip(workspaceId!, trip.id),
        expenseService.listByTrip(workspaceId!, trip.id),
      ])

      const newTripId = await tripService.create(
        workspaceId!,
        duplicateTrip(trip, code, dateKey)
      )

      const copyableExpenses = expenses.filter(isCopyableExpense)

      await Promise.all([
        ...revenues.map((revenue) =>
          revenueService.create(workspaceId!, duplicateRevenue(revenue, newTripId, dateKey))
        ),
        ...copyableExpenses.map((expense) =>
          expenseService.create(workspaceId!, duplicateExpense(expense, newTripId, dateKey))
        ),
      ])

      return {
        id: newTripId,
        code,
        dateKey,
        revenueCount: revenues.length,
        expenseCount: copyableExpenses.length,
        skippedCount: expenses.length - copyableExpenses.length,
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trips', workspaceId] })
      queryClient.invalidateQueries({ queryKey: ['revenues', workspaceId] })
      queryClient.invalidateQueries({ queryKey: ['expenses', workspaceId] })
    },
  })
}

export function useDeleteTrip() {
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => tripService.remove(workspaceId!, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['trips', workspaceId] }),
  })
}
