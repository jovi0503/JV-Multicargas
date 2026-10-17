import { useMemo, useState } from 'react'
import { Pencil, Plus, Trash2, Wrench } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { ConfirmDialog } from '@/components/ui/Modal'
import { PeriodSelect, selectClass } from '@/components/ui/PeriodSelect'
import { EmptyState } from '@/components/ui/states'
import { firestoreErrorMessage } from '@/firebase/errors'
import { useExpenses } from '@/features/expenses/useExpenses'
import { useVehicles } from '@/features/vehicles/useVehicles'
import { useNewParam } from '@/hooks/useNewParam'
import { toDateKey } from '@/lib/date'
import { formatCurrency, formatDateKey, formatKm } from '@/lib/format'
import { resolvePeriod } from '@/lib/period'
import { MaintenanceFormModal } from './MaintenanceFormModal'
import {
  isMaintenanceDue,
  MAINTENANCE_TYPE_LABEL,
  maintenanceFromLooseExpenses,
} from './maintenanceService'
import {
  useDeleteMaintenance,
  useMaintenanceCategoryId,
  useMaintenanceRecords,
} from './useMaintenance'
import type { MaintenanceRecord } from '@/types'

const iconButton =
  'grid size-8 place-items-center rounded-lg text-muted hover:bg-background hover:text-ink'

export function MaintenancePage() {
  const [periodId, setPeriodId] = useState('last-6')
  const [vehicleFilter, setVehicleFilter] = useState('')

  const period = useMemo(() => resolvePeriod(periodId), [periodId])
  const { data, isLoading, isError, refetch } = useMaintenanceRecords(period)
  const { data: expenses } = useExpenses(period)
  const maintenanceCategoryId = useMaintenanceCategoryId()
  const { data: vehicles } = useVehicles()
  const remove = useDeleteMaintenance()

  const [editing, setEditing] = useState<MaintenanceRecord | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [deleting, setDeleting] = useState<MaintenanceRecord | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useNewParam(() => {
    setEditing(undefined)
    setFormOpen(true)
  })

  const vehicleById = useMemo(
    () => new Map((vehicles ?? []).map((v) => [v.id, v])),
    [vehicles]
  )

  const today = toDateKey(new Date())

  const rows = useMemo(
    () =>
      [...(data ?? []), ...maintenanceFromLooseExpenses(expenses ?? [], maintenanceCategoryId)]
        .filter((m) => !vehicleFilter || m.vehicleId === vehicleFilter)
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [data, expenses, maintenanceCategoryId, vehicleFilter]
  )

  const columns: Column<MaintenanceRecord>[] = [
    {
      key: 'date',
      header: 'Data',
      sortValue: (m) => m.dateKey,
      render: (m) => <span className="tabular whitespace-nowrap">{formatDateKey(m.dateKey)}</span>,
    },
    {
      key: 'vehicle',
      header: 'Veículo',
      hideBelow: 900,
      sortValue: (m) => vehicleById.get(m.vehicleId)?.name,
      render: (m) => vehicleById.get(m.vehicleId)?.name ?? '—',
    },
    {
      key: 'type',
      header: 'Tipo',
      sortValue: (m) => MAINTENANCE_TYPE_LABEL[m.type],
      render: (m) => (
        <span className="rounded-full bg-background px-2.5 py-1 text-xs font-medium text-ink">
          {MAINTENANCE_TYPE_LABEL[m.type]}
        </span>
      ),
    },
    {
      key: 'description',
      header: 'Serviço',
      sortValue: (m) => m.description,
      render: (m) => (
        <div>
          <p className="text-ink">{m.description}</p>
          {m.workshopName && <p className="text-xs text-muted">{m.workshopName}</p>}
          {!m.id && (
            <p className="text-xs text-muted">
              Lançada em Despesas · edite para incluir odômetro e próxima revisão
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'odometer',
      header: 'Odômetro',
      align: 'right',
      hideBelow: 1100,
      sortValue: (m) => m.odometerKm,
      render: (m) => formatKm(m.odometerKm),
    },
    {
      key: 'next',
      header: 'Próxima',
      hideBelow: 900,
      sortValue: (m) => m.nextDueDateKey ?? m.nextDueOdometerKm,
      render: (m) => {
        if (!m.nextDueDateKey && m.nextDueOdometerKm === undefined) return '—'
        const due = isMaintenanceDue(m, today, vehicleById.get(m.vehicleId)?.currentOdometerKm)
        const text = m.nextDueDateKey
          ? formatDateKey(m.nextDueDateKey)
          : formatKm(m.nextDueOdometerKm)
        return (
          <span className={due ? 'font-semibold text-danger' : 'text-muted'}>
            {text}
            {due && ' · vencida'}
          </span>
        )
      },
    },
    {
      key: 'amount',
      header: 'Valor',
      align: 'right',
      sortValue: (m) => m.amountCents,
      render: (m) =>
        m.amountCents ? (
          <span className="font-semibold text-danger">{formatCurrency(m.amountCents)}</span>
        ) : (
          <span className="text-muted">sem custo</span>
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
        title="Manutenções"
        subtitle="Histórico de serviços e alerta de revisão por data ou quilometragem"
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
              Nova manutenção
            </button>
          </>
        }
      />

      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(m) => m.id || `despesa-${m.expenseId}`}
        loading={isLoading}
        error={isError}
        onRetry={() => refetch()}
        search={{
          placeholder: 'Buscar serviço ou oficina...',
          getText: (m) => `${m.description} ${m.workshopName ?? ''}`,
        }}
        toolbar={
          <select
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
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
        }
        empty={
          <EmptyState
            icon={Wrench}
            title="Nenhuma manutenção neste período."
            description="Registre os serviços para o painel avisar quando a próxima revisão chegar."
            action={
              <button
                type="button"
                onClick={() => {
                  setEditing(undefined)
                  setFormOpen(true)
                }}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                Registrar manutenção
              </button>
            }
          />
        }
        rowActions={(record) => (
          <>
            <button
              type="button"
              aria-label="Editar manutenção"
              onClick={() => {
                setEditing(record)
                setFormOpen(true)
              }}
              className={iconButton}
            >
              <Pencil className="size-4" />
            </button>
            {/* Linha derivada de despesa: exclui-se em Despesas, onde ela mora. */}
            {record.id && (
              <button
                type="button"
                aria-label="Excluir manutenção"
                onClick={() => {
                  setDeleteError(null)
                  setDeleting(record)
                }}
                className={`${iconButton} hover:text-danger`}
              >
                <Trash2 className="size-4" />
              </button>
            )}
          </>
        )}
      />

      <MaintenanceFormModal
        open={formOpen}
        record={editing}
        onClose={() => setFormOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={remove.isPending}
        title="Excluir manutenção"
        message={
          deleteError ??
          (deleting?.amountCents
            ? `Excluir esta manutenção? A despesa de ${formatCurrency(deleting.amountCents)} criada por ela é excluída junto — senão ficaria um gasto no extrato sem origem.`
            : 'Excluir esta manutenção? Ela não tem valor lançado, então nada muda no financeiro.')
        }
      />
    </>
  )
}
