import { useMemo, useState } from 'react'
import { Fuel, Pencil, Plus, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { ConfirmDialog } from '@/components/ui/Modal'
import { PeriodSelect, selectClass } from '@/components/ui/PeriodSelect'
import { EmptyState } from '@/components/ui/states'
import { firestoreErrorMessage } from '@/firebase/errors'
import { useVehicles } from '@/features/vehicles/useVehicles'
import { useNewParam } from '@/hooks/useNewParam'
import { formatCurrency, formatDateKey, formatKm, formatKmPerLiter } from '@/lib/format'
import { resolvePeriod } from '@/lib/period'
import { calculateFuelSegments } from '@/services/financial/reportCalculations'
import { FuelFormModal } from './FuelFormModal'
import { pricePerLiterCents } from './fuelService'
import { useDeleteFuelLog, useFuelLogs } from './useFuelLogs'
import type { FuelLog } from '@/types'

const iconButton =
  'grid size-8 place-items-center rounded-lg text-muted hover:bg-background hover:text-ink'

const liters = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

export function FuelPage() {
  const [periodId, setPeriodId] = useState('month')
  const [vehicleFilter, setVehicleFilter] = useState('')

  const period = useMemo(() => resolvePeriod(periodId), [periodId])
  const { data, isLoading, isError, refetch } = useFuelLogs(period)
  const { data: vehicles } = useVehicles()
  const remove = useDeleteFuelLog()

  const [editing, setEditing] = useState<FuelLog | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [deleting, setDeleting] = useState<FuelLog | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useNewParam(() => {
    setEditing(undefined)
    setFormOpen(true)
  })

  const vehicleName = useMemo(
    () => new Map((vehicles ?? []).map((v) => [v.id, v.name])),
    [vehicles]
  )

  const rows = useMemo(
    () => (data ?? []).filter((f) => !vehicleFilter || f.vehicleId === vehicleFilter),
    [data, vehicleFilter]
  )

  // Consumo por abastecimento, nao a media de 6 meses da ficha da viagem —
  // responde "esse abastecimento especifico rendeu quanto". O mais antigo do
  // periodo carregado fica sem par anterior, e mostra "—".
  const segments = useMemo(() => calculateFuelSegments(data ?? []), [data])

  // Soma `rows`, nao `data`: com um veiculo filtrado os cards precisam
  // acompanhar a tabela, senao mostram a frota inteira sob o titulo do veiculo.
  const totals = useMemo(() => {
    const totalLiters = rows.reduce((acc, f) => acc + f.liters, 0)
    const totalCents = rows.reduce((acc, f) => acc + f.totalAmountCents, 0)
    return {
      liters: totalLiters,
      cents: totalCents,
      // Preco medio ponderado pelo volume, nao media dos precos: um
      // abastecimento de 20 L nao pode pesar igual a um de 400 L.
      averagePrice: pricePerLiterCents({ liters: totalLiters, totalAmountCents: totalCents }),
    }
  }, [rows])

  const columns: Column<FuelLog>[] = [
    {
      key: 'date',
      header: 'Data',
      sortValue: (f) => f.dateKey,
      render: (f) => <span className="tabular whitespace-nowrap">{formatDateKey(f.dateKey)}</span>,
    },
    {
      key: 'vehicle',
      header: 'Veículo',
      sortValue: (f) => vehicleName.get(f.vehicleId),
      render: (f) => vehicleName.get(f.vehicleId) ?? '—',
    },
    {
      key: 'station',
      header: 'Posto',
      hideBelow: 900,
      sortValue: (f) => f.stationName,
      render: (f) => f.stationName ?? '—',
    },
    {
      key: 'odometer',
      header: 'Odômetro',
      align: 'right',
      hideBelow: 1100,
      sortValue: (f) => f.odometerKm,
      render: (f) => formatKm(f.odometerKm),
    },
    {
      key: 'consumption',
      header: 'Consumo',
      align: 'right',
      sortValue: (f) => segments.get(f.id)?.kmPerLiter,
      render: (f) => formatKmPerLiter(segments.get(f.id)?.kmPerLiter),
    },
    {
      key: 'liters',
      header: 'Litros',
      align: 'right',
      sortValue: (f) => f.liters,
      render: (f) => `${liters.format(f.liters)} L`,
    },
    {
      key: 'price',
      header: 'R$ / L',
      align: 'right',
      hideBelow: 900,
      sortValue: (f) => pricePerLiterCents(f),
      render: (f) => formatCurrency(pricePerLiterCents(f)),
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      sortValue: (f) => f.totalAmountCents,
      render: (f) => (
        <span className="font-semibold text-danger">{formatCurrency(f.totalAmountCents)}</span>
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
        title="Abastecimentos"
        subtitle="Cada abastecimento vira uma despesa de Diesel automaticamente"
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
              Novo abastecimento
            </button>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Summary label="Gasto com diesel" value={formatCurrency(totals.cents)} danger />
        <Summary label="Litros no período" value={`${liters.format(totals.liters)} L`} />
        <Summary label="Preço médio por litro" value={formatCurrency(totals.averagePrice)} />
      </div>

      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(f) => f.id}
        loading={isLoading}
        error={isError}
        onRetry={() => refetch()}
        search={{
          placeholder: 'Buscar posto...',
          getText: (f) => `${f.stationName ?? ''} ${vehicleName.get(f.vehicleId) ?? ''}`,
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
            icon={Fuel}
            title="Nenhum abastecimento neste período."
            description="Registre aqui em vez de lançar despesa de diesel na mão — assim o litro e o odômetro ficam guardados junto."
            action={
              <button
                type="button"
                onClick={() => {
                  setEditing(undefined)
                  setFormOpen(true)
                }}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                Registrar abastecimento
              </button>
            }
          />
        }
        rowActions={(fuelLog) => (
          <>
            <button
              type="button"
              aria-label="Editar abastecimento"
              onClick={() => {
                setEditing(fuelLog)
                setFormOpen(true)
              }}
              className={iconButton}
            >
              <Pencil className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Excluir abastecimento"
              onClick={() => {
                setDeleteError(null)
                setDeleting(fuelLog)
              }}
              className={`${iconButton} hover:text-danger`}
            >
              <Trash2 className="size-4" />
            </button>
          </>
        )}
      />

      <FuelFormModal open={formOpen} fuelLog={editing} onClose={() => setFormOpen(false)} />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={remove.isPending}
        title="Excluir abastecimento"
        message={
          deleteError ??
          `Excluir o abastecimento de ${formatDateKey(deleting?.dateKey)}? A despesa de Diesel de ${formatCurrency(deleting?.totalAmountCents)} criada por ele é excluída junto — senão ficaria um gasto no extrato sem nada que explicasse a origem.`
        }
      />
    </>
  )
}

function Summary({
  label,
  value,
  danger = false,
}: {
  label: string
  value: string
  danger?: boolean
}) {
  return (
    <Card className="px-5 py-4">
      <p className="font-mono text-[11px] font-bold tracking-wider text-muted uppercase">
        {label}
      </p>
      <p
        className={
          danger
            ? 'tabular mt-1 text-2xl font-bold text-danger'
            : 'tabular mt-1 text-2xl font-bold text-ink'
        }
      >
        {value}
      </p>
    </Card>
  )
}
