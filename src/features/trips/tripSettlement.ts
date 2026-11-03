import { revenueService } from '@/features/revenues/revenueService'
import { tripService } from './tripService'
import type { TripStatus } from '@/types'

/**
 * Concluir a viagem recebe o frete dela.
 *
 * Vale so na TRANSICAO para concluida: editar uma viagem que ja estava
 * concluida nao mexe em receita nenhuma — quem marcou uma receita como
 * pendente de proposito depois de concluir nao a ve voltar a "recebida".
 *
 * So `pending`. Receita atrasada, recebida ou cancelada fica como esta: atrasada
 * e cobranca em aberto que alguem marcou a mao, e concluir a entrega nao prova
 * que o dinheiro entrou.
 *
 * Chamar ANTES de gravar a viagem. Se a viagem falhar depois, o usuario salva de
 * novo e a transicao ainda vale (a viagem segue nao concluida) — a ordem
 * contraria deixaria a viagem concluida com o frete pendente para sempre, porque
 * o segundo salvamento ja nao seria uma transicao.
 *
 * A data de recebimento e o dia da conclusao, nao a data da receita: o dinheiro
 * entrou agora, nao no dia em que a viagem comecou.
 */
export async function settleRevenuesOnCompletion(
  workspaceId: string,
  tripId: string,
  nextStatus: TripStatus,
  todayKey: string
): Promise<number> {
  if (nextStatus !== 'completed') return 0

  const before = await tripService.get(workspaceId, tripId)
  if (!before || before.status === 'completed') return 0

  const revenues = await revenueService.listByTrip(workspaceId, tripId)
  const open = revenues.filter((revenue) => revenue.status === 'pending')
  if (open.length === 0) return 0

  await revenueService.markReceived(
    workspaceId,
    open.map((revenue) => revenue.id),
    todayKey
  )
  return open.length
}
