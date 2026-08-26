import { useState } from 'react'
import { Pencil, Plus, Trash2, Truck } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { ConfirmDialog } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/states'
import { firestoreErrorMessage } from '@/firebase/errors'
import { formatKm } from '@/lib/format'
import { formatPlate } from '@/lib/validation'
import { VehicleFormModal } from './VehicleFormModal'
import { useDeleteVehicle, useVehicles } from './useVehicles'
import type { Vehicle } from '@/types'

const iconButton =
  'grid size-8 place-items-center rounded-lg text-muted hover:bg-background hover:text-ink'

export function VehiclesPage() {
  const { data, isLoading, isError, refetch } = useVehicles()
  const remove = useDeleteVehicle()

  const [editing, setEditing] = useState<Vehicle | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [deleting, setDeleting] = useState<Vehicle | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const vehicles = data ?? []

  const columns: Column<Vehicle>[] = [
    {
      key: 'name',
      header: 'Veículo',
      sortValue: (v) => v.name,
      render: (v) => (
        <div>
          <p className="font-medium text-ink">{v.name}</p>
          {(v.brand || v.model) && (
            <p className="text-xs text-muted">{[v.brand, v.model].filter(Boolean).join(' · ')}</p>
          )}
        </div>
      ),
    },
    {
      key: 'plate',
      header: 'Placa',
      sortValue: (v) => v.plate,
      render: (v) => <span className="font-mono font-semibold">{formatPlate(v.plate)}</span>,
    },
    {
      key: 'year',
      header: 'Ano',
      align: 'right',
      hideBelow: 900,
      sortValue: (v) => v.year,
      render: (v) => v.year ?? '—',
    },
    {
      key: 'odometer',
      header: 'KM atual',
      align: 'right',
      sortValue: (v) => v.currentOdometerKm,
      render: (v) => formatKm(v.currentOdometerKm),
    },
    {
      key: 'active',
      header: 'Status',
      sortValue: (v) => (v.active ? 0 : 1),
      render: (v) => (
        <span
          className={
            v.active
              ? 'inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700'
              : 'inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600'
          }
        >
          <span className="size-1.5 rounded-full bg-current opacity-70" />
          {v.active ? 'Ativo' : 'Inativo'}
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
        title="Veículos"
        subtitle="Cadastre a frota para vincular viagens, abastecimentos e custos"
        actions={
          <button
            type="button"
            onClick={() => {
              setEditing(undefined)
              setFormOpen(true)
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            <Plus className="size-4" strokeWidth={3} />
            Novo veículo
          </button>
        }
      />

      <DataTable
        rows={vehicles}
        columns={columns}
        getRowId={(v) => v.id}
        loading={isLoading}
        error={isError}
        onRetry={() => refetch()}
        search={{
          placeholder: 'Buscar por nome ou placa...',
          getText: (v) => `${v.name} ${v.plate} ${v.brand ?? ''} ${v.model ?? ''}`,
        }}
        empty={
          <EmptyState
            icon={Truck}
            title="Nenhum veículo cadastrado."
            description="Cadastre o primeiro caminhão para começar a registrar viagens e custos."
            action={
              <button
                type="button"
                onClick={() => {
                  setEditing(undefined)
                  setFormOpen(true)
                }}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                Cadastrar veículo
              </button>
            }
          />
        }
        rowActions={(vehicle) => (
          <>
            <button
              type="button"
              aria-label={`Editar ${vehicle.name}`}
              onClick={() => {
                setEditing(vehicle)
                setFormOpen(true)
              }}
              className={iconButton}
            >
              <Pencil className="size-4" />
            </button>
            <button
              type="button"
              aria-label={`Excluir ${vehicle.name}`}
              onClick={() => {
                setDeleteError(null)
                setDeleting(vehicle)
              }}
              className={`${iconButton} hover:text-danger`}
            >
              <Trash2 className="size-4" />
            </button>
          </>
        )}
      />

      <VehicleFormModal
        open={formOpen}
        vehicle={editing}
        onClose={() => setFormOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={remove.isPending}
        title="Excluir veículo"
        message={
          deleteError ??
          `Excluir “${deleting?.name}” em definitivo? Viagens, abastecimentos e despesas já lançados continuam existindo, mas ficam sem veículo. Para apenas tirar da operação, prefira marcar como inativo.`
        }
      />
    </>
  )
}
