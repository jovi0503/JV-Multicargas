import { useMemo } from 'react'
import { CircleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { toDateKey } from '@/lib/date'
import { formatCurrency, formatDateKey } from '@/lib/format'
import {
  buildOccurrences,
  monthKeyOf,
  needsAttention,
  totalCents,
} from './recurringOccurrences'
import { usePaidRecurring, useRecurringExpenses } from './useRecurring'

/**
 * Faixa de aviso do painel — o motivo de existir do recurso: nao precisar de
 * um controle paralelo para lembrar de pagar.
 *
 * Some sozinha quando nao ha nada vencido nem proximo de vencer. Nao e um
 * popup de proposito: aviso que interrompe toda visita vira reflexo de fechar
 * sem ler, e ai deixa de avisar.
 */
export function RecurringAlert() {
  const todayKey = toDateKey(new Date())
  const monthKey = monthKeyOf(todayKey)

  const recurring = useRecurringExpenses()
  const paid = usePaidRecurring(monthKey)

  const pending = useMemo(
    () =>
      needsAttention(
        buildOccurrences({
          recurring: recurring.data ?? [],
          expenses: paid.data ?? [],
          monthKey,
          todayKey,
        })
      ),
    [recurring.data, paid.data, monthKey, todayKey]
  )

  // Sem dado ainda, ou nada a avisar: a faixa nao existe.
  if (recurring.isLoading || paid.isLoading || pending.length === 0) return null

  const overdue = pending.filter((o) => o.status === 'overdue')
  const dueSoon = pending.filter((o) => o.status === 'dueSoon')
  const critical = overdue.length > 0

  const plural = (n: number) => (n > 1 ? 's' : '')

  /*
   * O titulo precisa descrever o MESMO conjunto que o valor ao lado. Dizer
   * "2 vencidas" com o total de 4 itens faz o usuario achar que deve R$ 5.450
   * em duas contas.
   */
  const headline = [
    overdue.length > 0 &&
      `${overdue.length} despesa${plural(overdue.length)} fixa${plural(overdue.length)} vencida${plural(overdue.length)}`,
    dueSoon.length > 0 &&
      (overdue.length > 0
        ? `${dueSoon.length} a vencer`
        : `${dueSoon.length} despesa${plural(dueSoon.length)} fixa${plural(dueSoon.length)} vencendo`),
  ]
    .filter(Boolean)
    .join(' e ')

  return (
    <div
      className={cn(
        'mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border px-4 py-3',
        critical ? 'border-danger/30 bg-red-50' : 'border-warning/30 bg-amber-50'
      )}
    >
      <CircleAlert
        className={cn('size-5 shrink-0', critical ? 'text-danger' : 'text-warning')}
      />

      <div className="min-w-0 flex-1">
        <p className={cn('text-sm font-bold', critical ? 'text-danger' : 'text-warning')}>
          {headline}
          <span className="ml-2 font-semibold text-ink">
            {formatCurrency(totalCents(pending))}
          </span>
        </p>
        <p className="mt-0.5 truncate text-xs text-muted">
          {pending
            .slice(0, 3)
            .map((o) => `${o.recurring.name} (${formatDateKey(o.dueDateKey)})`)
            .join(' · ')}
          {pending.length > 3 && ` · +${pending.length - 3}`}
        </p>
      </div>

      <Link
        to="/despesas-fixas"
        className={cn(
          'shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold text-white',
          critical ? 'bg-danger hover:bg-red-700' : 'bg-warning hover:bg-amber-600'
        )}
      >
        Ver e pagar
      </Link>
    </div>
  )
}
