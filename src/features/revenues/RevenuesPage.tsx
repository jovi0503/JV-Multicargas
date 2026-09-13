import { useMemo, useState } from 'react'
import { Pencil, Plus, Trash2, TrendingUp } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { StatusBadge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { ConfirmDialog } from '@/components/ui/Modal'
import { PeriodSelect, selectClass } from '@/components/ui/PeriodSelect'
import { EmptyState } from '@/components/ui/states'
import { REVENUE_STATUS } from '@/constants/status'
import { firestoreErrorMessage } from '@/firebase/errors'
import { useClients } from '@/features/clients/useClients'
import { useVehicles } from '@/features/vehicles/useVehicles'
import { useNewParam } from '@/hooks/useNewParam'
import { formatCurrency, formatDateKey } from '@/lib/format'
import { resolvePeriod } from '@/lib/period'
import { RevenueFormModal } from './RevenueFormModal'
import { useDeleteRevenue, useRevenues } from './useRevenues'
import type { Revenue, RevenueStatus } from '@/types'

const iconButton =
  'grid size-8 place-items-center rounded-lg text-muted hover:bg-background hover:text-ink'

export function RevenuesPage() {
  const [periodId, setPeriodId] = useState('month')
  const [statusFilter, setStatusFilter] = useState<'' | RevenueStatus>('')
  const [clientFilter, setClientFilter] = useState('')

  const period = useMemo(() => resolvePeriod(periodId), [periodId])
  const { data, isLoading, isError, refetch } = useRevenues(period)
  const { data: clients } = useClients()
  const { data: vehicles } = useVehicles()
  const remove = useDeleteRevenue()

  const [editing, setEditing] = useState<Revenue | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [deleting, setDeleting] = useState<Revenue | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useNewParam(() => {
    setEditing(undefined)
    setFormOpen(true)
  })

  const clientName = useMemo(
    () => new Map((clients ?? []).map((c) => [c.id, c.name])),
    [clients]
  )
  const vehicleName = useMemo(
    () => new Map((vehicles ?? []).map((v) => [v.id, v.name])),
    [vehicles]
  )

  const rows = useMemo(
    () =>
      (data ?? []).filter(
        (r) =>
          (!statusFilter || r.status === statusFilter) &&
          (!clientFilter || r.clientId === clientFilter)
      ),
    [data, statusFilter, clientFilter]
  )

  /** §26 — cancelada não entra no faturamento. */
  const totals = useMemo(() => {
    const valid = (data ?? []).filter((r) => r.status !== 'canceled')
    const sum = (list: Revenue[]) => list.reduce((acc, r) => acc + r.amountCents, 0)
    return {
      total: sum(valid),
      received: sum(valid.filter((r) => r.status === 'received')),
      pending: sum(valid.filter((r) => r.status !== 'received')),
    }
  }, [data])

  const columns: Column<Revenue>[] = [
    {
      key: 'date',
      header: 'Data',
      sortValue: (r) => r.dateKey,
      render: (r) => <span className="tabular whitespace-nowrap">{formatDateKey(r.dateKey)}</span>,
    },
    {
      key: 'description',
      header: 'Descrição',
      sortValue: (r) => r.description,
      render: (r) => (
        <span className="font-medium text-ink">{r.description ?? 'Receita sem descrição'}</span>
      ),
    },
    {
      key: 'client',
      header: 'Cliente',
      hideBelow: 900,
      sortValue: (r) => (r.clientId ? clientName.get(r.clientId) : undefined),
      render: (r) => (r.clientId ? (clientName.get(r.clientId) ?? '—') : '—'),
    },
    {
      key: 'vehicle',
      header: 'Veículo',
      hideBelow: 1100,
      render: (r) => (r.vehicleId ? (vehicleName.get(r.vehicleId) ?? '—') : '—'),
    },
    {
      key: 'status',
      header: 'Situação',
      sortValue: (r) => r.status,
      render: (r) => <StatusBadge status={r.status} kind="revenue" />,
    },
    {
      key: 'amount',
      header: 'Valor',
      align: 'right',
      sortValue: (r) => r.amountCents,
      render: (r) => (
        <span
          className={
            r.status === 'canceled'
              ? 'text-muted line-through'
              : 'font-semibold text-emerald-600'
          }
        >
          {formatCurrency(r.amountCents)}
        </span>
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
        title="Receitas"
        subtitle="Fretes e demais entradas do período"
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
              Nova receita
            </button>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Summary label="Total do período" value={formatCurrency(totals.total)} emphasis />
        <Summary label="Já recebido" value={formatCurrency(totals.received)} />
        <Summary label="A receber" value={formatCurrency(totals.pending)} />
      </div>

      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(r) => r.id}
        loading={isLoading}
        error={isError}
        onRetry={() => refetch()}
        search={{
          placeholder: 'Buscar descrição...',
          getText: (r) => `${r.description ?? ''} ${r.clientId ? (clientName.get(r.clientId) ?? '') : ''}`,
        }}
        toolbar={
          <>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as '' | RevenueStatus)}
              className={selectClass}
              aria-label="Situação"
            >
              <option value="">Todas as situações</option>
              {(Object.keys(REVENUE_STATUS) as RevenueStatus[]).map((value) => (
                <option key={value} value={value}>
                  {REVENUE_STATUS[value].label}
                </option>
              ))}
            </select>
            <select
              value={clientFilter}
              onChange={(e) => setClientFilter(e.target.value)}
              className={selectClass}
              aria-label="Cliente"
            >
              <option value="">Todos os clientes</option>
              {(clients ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </>
        }
        empty={
          <EmptyState
            icon={TrendingUp}
            title="Nenhuma receita neste período."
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
                Registrar receita
              </button>
            }
          />
        }
        rowActions={(revenue) => (
          <>
            <button
              type="button"
              aria-label="Editar receita"
              onClick={() => {
                setEditing(revenue)
                setFormOpen(true)
              }}
              className={iconButton}
            >
              <Pencil className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Excluir receita"
              onClick={() => {
                setDeleteError(null)
                setDeleting(revenue)
              }}
              className={`${iconButton} hover:text-danger`}
            >
              <Trash2 className="size-4" />
            </button>
          </>
        )}
      />

      <RevenueFormModal open={formOpen} revenue={editing} onClose={() => setFormOpen(false)} />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={remove.isPending}
        title="Excluir receita"
        message={
          deleteError ??
          `Excluir ${formatCurrency(deleting?.amountCents)} de ${formatDateKey(deleting?.dateKey)}? O faturamento e o lucro do período mudam na hora. Se a receita apenas não se concretizou, prefira marcá-la como cancelada — assim ela sai da conta mas o histórico fica.`
        }
      />
    </>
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
    <Card className="px-5 py-4">
      <p className="font-mono text-[11px] font-bold tracking-wider text-muted uppercase">
        {label}
      </p>
      <p
        className={
          emphasis
            ? 'tabular mt-1 text-2xl font-bold text-emerald-600'
            : 'tabular mt-1 text-2xl font-bold text-ink'
        }
      >
        {value}
      </p>
    </Card>
  )
}
