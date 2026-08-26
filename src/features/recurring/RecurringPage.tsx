import { useMemo, useState } from 'react'
import { CalendarClock, Check, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/Modal'
import { selectClass } from '@/components/ui/PeriodSelect'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { firestoreErrorMessage } from '@/firebase/errors'
import { useCategories } from '@/features/categories/useCategories'
import { CategoryChip } from '@/features/expenses/ExpensesPage'
import { useNewParam } from '@/hooks/useNewParam'
import { cn } from '@/lib/cn'
import { MONTH_NAMES, toDateKey } from '@/lib/date'
import { formatCurrency, formatDateKey } from '@/lib/format'
import { PayRecurringModal } from './PayRecurringModal'
import { RecurringFormModal } from './RecurringFormModal'
import {
  buildOccurrences,
  monthKeyOf,
  totalCents,
  type Occurrence,
  type OccurrenceStatus,
} from './recurringOccurrences'
import {
  useDeleteRecurring,
  usePaidRecurring,
  useRecurringExpenses,
  useUndoPayRecurring,
} from './useRecurring'
import type { RecurringExpense } from '@/types'

const iconButton =
  'grid size-8 place-items-center rounded-lg text-muted hover:bg-background hover:text-ink'

const STATUS: Record<OccurrenceStatus, { label: string; chip: string; dot: string }> = {
  paid: { label: 'Paga', chip: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-600' },
  overdue: { label: 'Vencida', chip: 'bg-red-50 text-danger', dot: 'bg-danger' },
  dueSoon: { label: 'A vencer', chip: 'bg-amber-50 text-warning', dot: 'bg-warning' },
  upcoming: { label: 'Em aberto', chip: 'bg-background text-muted', dot: 'bg-muted' },
}

/** Doze meses para tras e tres para frente — cobre planejar e regularizar atraso. */
function monthOptions(): { id: string; label: string }[] {
  const now = new Date()
  return Array.from({ length: 16 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() + 3 - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    return { id: key, label: `${MONTH_NAMES[d.getMonth()]} de ${d.getFullYear()}` }
  })
}

export function RecurringPage() {
  const todayKey = toDateKey(new Date())
  const [monthKey, setMonthKey] = useState(() => monthKeyOf(todayKey))
  const months = useMemo(monthOptions, [])

  const recurring = useRecurringExpenses()
  const paid = usePaidRecurring(monthKey)
  const { data: categories } = useCategories()
  const remove = useDeleteRecurring()
  const undo = useUndoPayRecurring()

  const [editing, setEditing] = useState<RecurringExpense | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [paying, setPaying] = useState<Occurrence | null>(null)
  const [deleting, setDeleting] = useState<RecurringExpense | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  useNewParam(() => {
    setEditing(undefined)
    setFormOpen(true)
  })

  const categoryById = useMemo(
    () => new Map((categories ?? []).map((c) => [c.id, c])),
    [categories]
  )

  const occurrences = useMemo(
    () =>
      buildOccurrences({
        recurring: recurring.data ?? [],
        expenses: paid.data ?? [],
        monthKey,
        todayKey,
      }),
    [recurring.data, paid.data, monthKey, todayKey]
  )

  const openCents = totalCents(occurrences.filter((o) => o.status !== 'paid'))
  const paidCents = totalCents(occurrences.filter((o) => o.status === 'paid'))

  async function confirmDelete() {
    if (!deleting) return
    setActionError(null)
    try {
      await remove.mutateAsync(deleting.id)
      setDeleting(null)
    } catch (error) {
      setActionError(firestoreErrorMessage(error))
    }
  }

  async function undoPayment(occurrence: Occurrence) {
    if (!occurrence.expense) return
    setActionError(null)
    try {
      await undo.mutateAsync(occurrence.expense.id)
    } catch (error) {
      setActionError(firestoreErrorMessage(error))
    }
  }

  const header = (
    <PageHeader
      title="Despesas fixas"
      subtitle="O que vence todo mês, e o que já foi pago"
      actions={
        <>
          <select
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className={selectClass}
            aria-label="Mês"
          >
            {months.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              setEditing(undefined)
              setFormOpen(true)
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            <Plus className="size-4" strokeWidth={3} />
            Nova despesa fixa
          </button>
        </>
      }
    />
  )

  /*
   * Se a busca dos pagamentos falhar, a tela nao pode mostrar tudo como em
   * aberto: o usuario pagaria de novo o que ja pagou. Mesmo princípio do painel.
   */
  if (recurring.isError || paid.isError) {
    return (
      <>
        {header}
        <Card>
          <ErrorState
            title="Não foi possível carregar as despesas fixas."
            description="A situação de pagamento não é exibida para não induzir a pagar duas vezes."
            onRetry={() => {
              recurring.refetch()
              paid.refetch()
            }}
          />
        </Card>
      </>
    )
  }

  return (
    <>
      {header}

      {actionError && (
        <p className="mb-4 rounded-xl border border-danger/30 bg-red-50 px-4 py-3 text-sm text-danger">
          {actionError}
        </p>
      )}

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="px-4 py-4 sm:px-5">
          <p className="font-mono text-[11px] font-bold tracking-wider text-muted uppercase">
            Em aberto no mês
          </p>
          <p className="tabular mt-1 text-lg font-bold text-danger sm:text-2xl">
            {formatCurrency(openCents)}
          </p>
        </Card>
        <Card className="px-4 py-4 sm:px-5">
          <p className="font-mono text-[11px] font-bold tracking-wider text-muted uppercase">
            Já pago no mês
          </p>
          <p className="tabular mt-1 text-lg font-bold text-emerald-600 sm:text-2xl">
            {formatCurrency(paidCents)}
          </p>
        </Card>
      </div>

      <Card>
        {recurring.isLoading || paid.isLoading ? (
          <div className="space-y-3 px-5 py-5">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : occurrences.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="Nenhuma despesa fixa neste mês."
            description="Cadastre financiamento, seguro, rastreador, contabilidade — o que se repete todo mês."
            action={
              <button
                type="button"
                onClick={() => {
                  setEditing(undefined)
                  setFormOpen(true)
                }}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                Cadastrar despesa fixa
              </button>
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {occurrences.map((o) => {
              const tone = STATUS[o.status]
              return (
                <li
                  key={o.recurring.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4"
                >
                  {/* basis-full no celular: disputando a linha com chip, valor e
                      botao, o nome sobrava como "Finan..." — e o nome e o que
                      identifica a conta. */}
                  <div className="flex min-w-0 basis-full items-center gap-3 sm:basis-0 sm:flex-1">
                    <span className={cn('size-2 shrink-0 rounded-full', tone.dot)} />
                    <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{o.recurring.name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                      <span>Vence {formatDateKey(o.dueDateKey)}</span>
                      {o.status === 'overdue' && (
                        <span className="font-semibold text-danger">
                          · {Math.abs(o.daysUntilDue)} dia(s) em atraso
                        </span>
                      )}
                      {o.status === 'dueSoon' && (
                        <span className="font-semibold text-warning">
                          · {o.daysUntilDue === 0 ? 'vence hoje' : `em ${o.daysUntilDue} dia(s)`}
                        </span>
                      )}
                      {o.expense && o.expense.dateKey !== o.dueDateKey && (
                        <span>· pago em {formatDateKey(o.expense.dateKey)}</span>
                      )}
                    </p>
                    </div>
                  </div>

                  <CategoryChip category={categoryById.get(o.recurring.categoryId)} />

                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-xs font-semibold',
                      tone.chip
                    )}
                  >
                    {tone.label}
                  </span>

                  <span className="tabular ml-auto shrink-0 text-right font-semibold text-ink sm:ml-0 sm:w-28">
                    {formatCurrency(o.expense?.amountCents ?? o.recurring.amountCents)}
                  </span>

                  <div className="flex shrink-0 items-center gap-1">
                    {o.status === 'paid' ? (
                      <button
                        type="button"
                        onClick={() => undoPayment(o)}
                        disabled={undo.isPending}
                        title="Desfazer pagamento e apagar a despesa"
                        className={`${iconButton} disabled:opacity-40`}
                        aria-label={`Desfazer pagamento de ${o.recurring.name}`}
                      >
                        <RotateCcw className="size-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPaying(o)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white hover:bg-primary-hover"
                      >
                        <Check className="size-4" strokeWidth={3} />
                        Pagar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(o.recurring)
                        setFormOpen(true)
                      }}
                      className={iconButton}
                      aria-label={`Editar ${o.recurring.name}`}
                    >
                      <Pencil className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActionError(null)
                        setDeleting(o.recurring)
                      }}
                      className={`${iconButton} hover:text-danger`}
                      aria-label={`Excluir ${o.recurring.name}`}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      <RecurringFormModal
        open={formOpen}
        recurring={editing}
        onClose={() => setFormOpen(false)}
      />

      <PayRecurringModal
        occurrence={paying}
        monthKey={monthKey}
        onClose={() => setPaying(null)}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={remove.isPending}
        title="Excluir despesa fixa"
        message={`Excluir "${deleting?.name}"? Ela para de vencer nos próximos meses. As despesas já pagas continuam no financeiro — para parar de cobrar sem excluir, desmarque "Ativa".`}
      />
    </>
  )
}
