import { useMemo, useState } from 'react'
import { Pencil, Plus, Trash2, TrendingDown } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { ConfirmDialog } from '@/components/ui/Modal'
import { PeriodSelect, selectClass } from '@/components/ui/PeriodSelect'
import { EmptyState } from '@/components/ui/states'
import { KIND_LABEL } from '@/constants/categories'
import { firestoreErrorMessage } from '@/firebase/errors'
import { useCategories } from '@/features/categories/useCategories'
import { useVehicles } from '@/features/vehicles/useVehicles'
import { useNewParam } from '@/hooks/useNewParam'
import { formatCurrency, formatDateKey } from '@/lib/format'
import { resolvePeriod } from '@/lib/period'
import { ExpenseFormModal } from './ExpenseFormModal'
import { LinkedSourceBadge } from './LinkedSourceBadge'
import { useDeleteExpense, useExpenses } from './useExpenses'
import type { Expense, ExpenseCategory, ExpenseCategoryKind } from '@/types'

const iconButton =
  'grid size-8 place-items-center rounded-lg text-muted hover:bg-background hover:text-ink'

export function ExpensesPage() {
  const [periodId, setPeriodId] = useState('month')
  const [categoryFilter, setCategoryFilter] = useState('')

  const period = useMemo(() => resolvePeriod(periodId), [periodId])
  const { data, isLoading, isError, refetch } = useExpenses(period)
  const { data: categories } = useCategories()
  const { data: vehicles } = useVehicles()
  const remove = useDeleteExpense()

  const [editing, setEditing] = useState<Expense | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [deleting, setDeleting] = useState<Expense | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useNewParam(() => {
    setEditing(undefined)
    setFormOpen(true)
  })

  const categoryById = useMemo(
    () => new Map((categories ?? []).map((c) => [c.id, c])),
    [categories]
  )
  const vehicleName = useMemo(
    () => new Map((vehicles ?? []).map((v) => [v.id, v.name])),
    [vehicles]
  )

  const rows = useMemo(
    () => (data ?? []).filter((e) => !categoryFilter || e.categoryId === categoryFilter),
    [data, categoryFilter]
  )

  /** §26 — o resumo separa por `kind` da categoria, não por nome. */
  const totals = useMemo(() => {
    const byKind = (kind: ExpenseCategoryKind) =>
      (data ?? [])
        .filter((e) => (categoryById.get(e.categoryId)?.kind ?? 'extra') === kind)
        .reduce((acc, e) => acc + e.amountCents, 0)

    const operational = byKind('operational')
    const fixed = byKind('fixed')
    const extra = byKind('extra')
    return { operational, fixed, extra, total: operational + fixed + extra }
  }, [data, categoryById])

  const columns: Column<Expense>[] = [
    {
      key: 'date',
      header: 'Data',
      sortValue: (e) => e.dateKey,
      render: (e) => <span className="tabular whitespace-nowrap">{formatDateKey(e.dateKey)}</span>,
    },
    {
      key: 'category',
      header: 'Categoria',
      sortValue: (e) => categoryById.get(e.categoryId)?.name,
      render: (e) => <CategoryChip category={categoryById.get(e.categoryId)} />,
    },
    {
      key: 'description',
      header: 'Descrição',
      sortValue: (e) => e.description,
      render: (e) => (
        <div>
          <p className="text-ink">{e.description ?? '—'}</p>
          <div className="flex items-center gap-2">
            {e.vendorName && <p className="text-xs text-muted">{e.vendorName}</p>}
            <LinkedSourceBadge expense={e} />
          </div>
        </div>
      ),
    },
    {
      key: 'vehicle',
      header: 'Veículo',
      hideBelow: 900,
      render: (e) => (e.vehicleId ? (vehicleName.get(e.vehicleId) ?? '—') : '—'),
    },
    {
      key: 'amount',
      header: 'Valor',
      align: 'right',
      sortValue: (e) => e.amountCents,
      render: (e) => (
        <span className="font-semibold text-danger">{formatCurrency(e.amountCents)}</span>
      ),
    },
  ]

  async function confirmDelete() {
    if (!deleting) return
    setDeleteError(null)
    try {
      await remove.mutateAsync(deleting.id)
      setDeleting(null)
    } catch (error) {
      setDeleteError(firestoreErrorMessage(error))
    }
  }

  return (
    <>
      <PageHeader
        title="Despesas"
        subtitle="Todo custo do período, classificado por categoria"
        actions={
          <>
            <PeriodSelect value={periodId} onChange={setPeriodId} />
            <button
              type="button"
              onClick={() => {
                setEditing(undefined)
                setFormOpen(true)
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              <Plus className="size-4" strokeWidth={3} />
              Nova despesa
            </button>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Summary label="Gastos totais" value={formatCurrency(totals.total)} emphasis />
        <Summary label="Operacional" value={formatCurrency(totals.operational)} />
        <Summary label="Fixo" value={formatCurrency(totals.fixed)} />
        <Summary label="Extra" value={formatCurrency(totals.extra)} />
      </div>

      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(e) => e.id}
        loading={isLoading}
        error={isError}
        onRetry={() => refetch()}
        search={{
          placeholder: 'Buscar descrição ou fornecedor...',
          getText: (e) =>
            `${e.description ?? ''} ${e.vendorName ?? ''} ${categoryById.get(e.categoryId)?.name ?? ''}`,
        }}
        toolbar={
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={selectClass}
            aria-label="Categoria"
          >
            <option value="">Todas as categorias</option>
            {(['operational', 'fixed', 'extra'] as ExpenseCategoryKind[]).map((group) => {
              const inGroup = (categories ?? []).filter((c) => c.kind === group)
              if (!inGroup.length) return null
              return (
                <optgroup key={group} label={KIND_LABEL[group]}>
                  {inGroup.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </optgroup>
              )
            })}
          </select>
        }
        empty={
          <EmptyState
            icon={TrendingDown}
            title="Nenhuma despesa neste período."
            description={`Nada registrado entre ${formatDateKey(period.startDateKey)} e ${formatDateKey(period.endDateKey)}.`}
            action={
              <button
                type="button"
                onClick={() => {
                  setEditing(undefined)
                  setFormOpen(true)
                }}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                Registrar despesa
              </button>
            }
          />
        }
        // Despesa vinda de abastecimento ou manutenção só se mexe na origem:
        // editar aqui seria sobrescrito, e excluir deixaria o registro
        // apontando para uma despesa inexistente.
        rowActions={(expense) =>
          expense.sourceCollection ? (
            <LinkedSourceBadge expense={expense} />
          ) : (
          <>
            <button
              type="button"
              aria-label="Editar despesa"
              onClick={() => {
                setEditing(expense)
                setFormOpen(true)
              }}
              className={iconButton}
            >
              <Pencil className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Excluir despesa"
              onClick={() => {
                setDeleteError(null)
                setDeleting(expense)
              }}
              className={`${iconButton} hover:text-danger`}
            >
              <Trash2 className="size-4" />
            </button>
          </>
          )
        }
      />

      <ExpenseFormModal open={formOpen} expense={editing} onClose={() => setFormOpen(false)} />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={remove.isPending}
        title="Excluir despesa"
        message={
          deleteError ??
          `Excluir ${formatCurrency(deleting?.amountCents)} de ${formatDateKey(deleting?.dateKey)}? O gasto total e o lucro do período mudam na hora.`
        }
      />
    </>
  )
}

export function CategoryChip({ category }: { category?: ExpenseCategory }) {
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <span
        className="size-2.5 shrink-0 rounded-full"
        style={{ background: category?.color ?? '#94A3B8' }}
      />
      {category?.name ?? 'Sem categoria'}
    </span>
  )
}

function Summary({
  label,
  value,
  emphasis = false,
}: {
  label: string
  value: string
  emphasis?: boolean
}) {
  return (
    // px-4/text-lg no celular: em duas colunas a 390px, "R$ 10.577,13" a 24px
    // estourava a caixa em 30px e o valor aparecia cortado. Medido, nao chutado.
    <Card className="px-4 py-4 sm:px-5">
      <p className="font-mono text-[11px] font-bold tracking-wider text-muted uppercase">
        {label}
      </p>
      <p
        className={
          emphasis
            ? 'tabular mt-1 text-lg font-bold text-danger sm:text-2xl'
            : 'tabular mt-1 text-lg font-bold text-ink sm:text-2xl'
        }
      >
        {value}
      </p>
    </Card>
  )
}
