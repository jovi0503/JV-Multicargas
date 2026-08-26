import { useMemo, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, Pencil, ReceiptText, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { StatusBadge } from '@/components/ui/Badge'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { ConfirmDialog } from '@/components/ui/Modal'
import { PeriodSelect, selectClass } from '@/components/ui/PeriodSelect'
import { EmptyState } from '@/components/ui/states'
import { firestoreErrorMessage } from '@/firebase/errors'
import { useCategories } from '@/features/categories/useCategories'
import { useVehicles } from '@/features/vehicles/useVehicles'
import { ExpenseFormModal } from '@/features/expenses/ExpenseFormModal'
import { CategoryChip } from '@/features/expenses/ExpensesPage'
import { LinkedSourceBadge } from '@/features/expenses/LinkedSourceBadge'
import { useDeleteExpense, useExpenses } from '@/features/expenses/useExpenses'
import { RevenueFormModal } from '@/features/revenues/RevenueFormModal'
import { useDeleteRevenue, useRevenues } from '@/features/revenues/useRevenues'
import { formatCurrency, formatDateKey } from '@/lib/format'
import { resolvePeriod } from '@/lib/period'
import type { Expense, ExpenseCategory, Revenue } from '@/types'

const iconButton =
  'grid size-8 place-items-center rounded-lg text-muted hover:bg-background hover:text-ink'

/**
 * Uma linha do extrato. Receita e despesa viram a mesma forma para poderem
 * ser ordenadas juntas.
 *
 * §23 manda incluir abastecimentos e manutenções "que geraram despesa", sem
 * duplicar. Eles não aparecem aqui como itens próprios de propósito: o dinheiro
 * deles mora na despesa vinculada por `expenseId`. Listar os dois contaria o
 * mesmo gasto duas vezes.
 */
type Entry = {
  id: string
  kind: 'revenue' | 'expense'
  dateKey: string
  description: string
  category?: ExpenseCategory
  vehicleId?: string
  amountCents: number
  revenue?: Revenue
  expense?: Expense
}

export function StatementPage() {
  const [periodId, setPeriodId] = useState('month')
  const [typeFilter, setTypeFilter] = useState<'' | 'revenue' | 'expense'>('')
  const [vehicleFilter, setVehicleFilter] = useState('')

  const period = useMemo(() => resolvePeriod(periodId), [periodId])
  const revenues = useRevenues(period)
  const expenses = useExpenses(period)
  const { data: categories } = useCategories()
  const { data: vehicles } = useVehicles()

  const removeRevenue = useDeleteRevenue()
  const removeExpense = useDeleteExpense()

  const [editingRevenue, setEditingRevenue] = useState<Revenue | undefined>()
  const [editingExpense, setEditingExpense] = useState<Expense | undefined>()
  const [deleting, setDeleting] = useState<Entry | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const categoryById = useMemo(
    () => new Map((categories ?? []).map((c) => [c.id, c])),
    [categories]
  )
  const vehicleName = useMemo(
    () => new Map((vehicles ?? []).map((v) => [v.id, v.name])),
    [vehicles]
  )

  const entries = useMemo<Entry[]>(() => {
    const fromRevenues: Entry[] = (revenues.data ?? []).map((revenue) => ({
      id: `r-${revenue.id}`,
      kind: 'revenue',
      dateKey: revenue.dateKey,
      description: revenue.description ?? 'Receita sem descrição',
      vehicleId: revenue.vehicleId,
      amountCents: revenue.amountCents,
      revenue,
    }))

    const fromExpenses: Entry[] = (expenses.data ?? []).map((expense) => ({
      id: `e-${expense.id}`,
      kind: 'expense',
      dateKey: expense.dateKey,
      description: expense.description ?? expense.vendorName ?? 'Despesa sem descrição',
      category: categoryById.get(expense.categoryId),
      vehicleId: expense.vehicleId,
      amountCents: expense.amountCents,
      expense,
    }))

    return [...fromRevenues, ...fromExpenses]
      .filter((entry) => !typeFilter || entry.kind === typeFilter)
      .filter((entry) => !vehicleFilter || entry.vehicleId === vehicleFilter)
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
  }, [revenues.data, expenses.data, categoryById, typeFilter, vehicleFilter])

  const totals = useMemo(() => {
    const inflow = entries
      .filter((e) => e.kind === 'revenue' && e.revenue?.status !== 'canceled')
      .reduce((acc, e) => acc + e.amountCents, 0)
    const outflow = entries
      .filter((e) => e.kind === 'expense')
      .reduce((acc, e) => acc + e.amountCents, 0)
    return { inflow, outflow, balance: inflow - outflow }
  }, [entries])

  const columns: Column<Entry>[] = [
    {
      key: 'date',
      header: 'Data',
      sortValue: (e) => e.dateKey,
      render: (e) => <span className="tabular whitespace-nowrap">{formatDateKey(e.dateKey)}</span>,
    },
    {
      key: 'type',
      header: 'Tipo',
      sortValue: (e) => e.kind,
      render: (e) =>
        e.kind === 'revenue' ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
            <ArrowUpRight className="size-3" strokeWidth={2.5} />
            Entrada
          </span>
        ) : (
          <span
            className={
              // §25 — extra em laranja, operacional e fixo em vermelho
              e.category?.kind === 'extra'
                ? 'inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700'
                : 'inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600'
            }
          >
            <ArrowDownRight className="size-3" strokeWidth={2.5} />
            Saída
          </span>
        ),
    },
    {
      key: 'description',
      header: 'Descrição',
      sortValue: (e) => e.description,
      render: (e) => <span className="text-ink">{e.description}</span>,
    },
    {
      key: 'category',
      header: 'Categoria',
      hideBelow: 900,
      sortValue: (e) => e.category?.name,
      render: (e) => (e.kind === 'expense' ? <CategoryChip category={e.category} /> : '—'),
    },
    {
      key: 'vehicle',
      header: 'Veículo',
      hideBelow: 1100,
      render: (e) => (e.vehicleId ? (vehicleName.get(e.vehicleId) ?? '—') : '—'),
    },
    {
      key: 'status',
      header: 'Situação',
      hideBelow: 900,
      render: (e) =>
        e.revenue ? <StatusBadge status={e.revenue.status} kind="revenue" /> : '—',
    },
    {
      key: 'amount',
      header: 'Valor',
      align: 'right',
      sortValue: (e) => (e.kind === 'revenue' ? e.amountCents : -e.amountCents),
      render: (e) => (
        <span
          className={
            e.revenue?.status === 'canceled'
              ? 'text-muted line-through'
              : e.kind === 'revenue'
                ? 'font-semibold text-emerald-600'
                : e.category?.kind === 'extra'
                  ? 'font-semibold text-primary'
                  : 'font-semibold text-danger'
          }
        >
          {e.kind === 'revenue' ? '+' : '−'} {formatCurrency(e.amountCents)}
        </span>
      ),
    },
  ]

  async function confirmDelete() {
    if (!deleting) return
    setDeleteError(null)
    try {
      if (deleting.revenue) await removeRevenue.mutateAsync(deleting.revenue.id)
      else if (deleting.expense) await removeExpense.mutateAsync(deleting.expense.id)
      setDeleting(null)
    } catch (error) {
      setDeleteError(firestoreErrorMessage(error))
    }
  }

  return (
    <>
      <PageHeader
        title="Extrato"
        subtitle="Entradas e saídas do período, em ordem cronológica"
        actions={<PeriodSelect value={periodId} onChange={setPeriodId} />}
      />

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Summary label="Entradas" value={formatCurrency(totals.inflow)} tone="revenue" />
        <Summary label="Saídas" value={formatCurrency(totals.outflow)} tone="expense" />
        <Summary
          label="Saldo do período"
          value={formatCurrency(totals.balance)}
          tone={totals.balance < 0 ? 'expense' : 'revenue'}
          emphasis
        />
      </div>

      <DataTable
        rows={entries}
        columns={columns}
        getRowId={(e) => e.id}
        loading={revenues.isLoading || expenses.isLoading}
        error={revenues.isError || expenses.isError}
        onRetry={() => {
          revenues.refetch()
          expenses.refetch()
        }}
        pageSize={15}
        search={{
          placeholder: 'Buscar lançamento...',
          getText: (e) => `${e.description} ${e.category?.name ?? ''}`,
        }}
        toolbar={
          <>
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value as typeof typeFilter)}
              className={selectClass}
              aria-label="Tipo"
            >
              <option value="">Entradas e saídas</option>
              <option value="revenue">Só entradas</option>
              <option value="expense">Só saídas</option>
            </select>
            <select
              value={vehicleFilter}
              onChange={(event) => setVehicleFilter(event.target.value)}
              className={selectClass}
              aria-label="Veículo"
            >
              <option value="">Todos os veículos</option>
              {(vehicles ?? []).map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.name}
                </option>
              ))}
            </select>
          </>
        }
        empty={
          <EmptyState
            icon={ReceiptText}
            title="Nenhum lançamento neste período."
            description={`Nada entre ${formatDateKey(period.startDateKey)} e ${formatDateKey(period.endDateKey)}. Registre uma receita ou despesa para o extrato começar a encher.`}
          />
        }
        rowActions={(entry) =>
          entry.expense?.sourceCollection ? (
            <LinkedSourceBadge expense={entry.expense} />
          ) : (
          <>
            <button
              type="button"
              aria-label="Editar lançamento"
              onClick={() => {
                if (entry.revenue) setEditingRevenue(entry.revenue)
                else setEditingExpense(entry.expense)
              }}
              className={iconButton}
            >
              <Pencil className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Excluir lançamento"
              onClick={() => {
                setDeleteError(null)
                setDeleting(entry)
              }}
              className={`${iconButton} hover:text-danger`}
            >
              <Trash2 className="size-4" />
            </button>
          </>
          )
        }
      />

      <RevenueFormModal
        open={Boolean(editingRevenue)}
        revenue={editingRevenue}
        onClose={() => setEditingRevenue(undefined)}
      />
      <ExpenseFormModal
        open={Boolean(editingExpense)}
        expense={editingExpense}
        onClose={() => setEditingExpense(undefined)}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={removeRevenue.isPending || removeExpense.isPending}
        title={deleting?.kind === 'revenue' ? 'Excluir receita' : 'Excluir despesa'}
        message={
          deleteError ??
          `Excluir ${formatCurrency(deleting?.amountCents)} de ${formatDateKey(deleting?.dateKey)}? O saldo e o lucro do período mudam na hora.`
        }
      />
    </>
  )
}

/**
 * Nao usa <Card> no destaque de proposito: o Card fixa `bg-surface`, e passar
 * `bg-navy` por className vira conflito de utilitario de mesma propriedade —
 * quem ganha e a ordem no CSS gerado, nao a ordem na string. O resultado era
 * texto branco sobre fundo branco.
 */
function Summary({
  label,
  value,
  tone,
  emphasis = false,
}: {
  label: string
  value: string
  tone: 'revenue' | 'expense'
  emphasis?: boolean
}) {
  return (
    <div
      className={
        emphasis
          ? 'rounded-2xl border border-navy bg-navy px-5 py-4 shadow-[0_8px_24px_rgba(7,43,83,0.18)]'
          : 'rounded-2xl border border-line bg-surface px-5 py-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]'
      }
    >
      <p
        className={
          emphasis
            ? 'font-mono text-[11px] font-bold tracking-wider text-white/60 uppercase'
            : 'font-mono text-[11px] font-bold tracking-wider text-muted uppercase'
        }
      >
        {label}
      </p>
      <p
        className={
          emphasis
            ? 'tabular mt-1 text-2xl font-bold text-white'
            : tone === 'revenue'
              ? 'tabular mt-1 text-2xl font-bold text-emerald-600'
              : 'tabular mt-1 text-2xl font-bold text-danger'
        }
      >
        {value}
      </p>
    </div>
  )
}
