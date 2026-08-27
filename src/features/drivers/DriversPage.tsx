import { useState } from 'react'
import { Pencil, Plus, Trash2, Users } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { ConfirmDialog } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/states'
import { firestoreErrorMessage } from '@/firebase/errors'
import { formatDocument } from '@/lib/validation'
import { DriverFormModal } from './DriverFormModal'
import { DriverTripsModal } from './DriverTripsModal'
import { useDeleteDriver, useDrivers } from './useDrivers'
import type { Driver } from '@/types'

const iconButton =
  'grid size-8 place-items-center rounded-lg text-muted hover:bg-background hover:text-ink'

export function DriversPage() {
  const { data, isLoading, isError, refetch } = useDrivers()
  const remove = useDeleteDriver()

  const [editing, setEditing] = useState<Driver | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [deleting, setDeleting] = useState<Driver | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [viewing, setViewing] = useState<Driver | null>(null)

  const columns: Column<Driver>[] = [
    {
      key: 'name',
      header: 'Motorista',
      sortValue: (d) => d.name,
      // Botão, não div clicável: entra na navegação por teclado e é anunciado
      // como ação por leitor de tela.
      render: (d) => (
        <button
          type="button"
          onClick={() => setViewing(d)}
          className="text-left font-medium text-ink hover:text-blue hover:underline"
        >
          {d.name}
        </button>
      ),
    },
    {
      key: 'phone',
      header: 'Telefone',
      render: (d) => d.phone ?? '—',
    },
    {
      key: 'cpf',
      header: 'CPF',
      hideBelow: 900,
      render: (d) => <span className="tabular">{formatDocument(d.cpf)}</span>,
    },
    {
      key: 'cnh',
      header: 'CNH',
      hideBelow: 1100,
      sortValue: (d) => d.cnhCategory,
      render: (d) =>
        d.cnhCategory ? (
          <span className="rounded-md bg-background px-2 py-0.5 font-mono text-xs font-bold">
            {d.cnhCategory}
          </span>
        ) : (
          '—'
        ),
    },
    {
      key: 'active',
      header: 'Status',
      sortValue: (d) => (d.active ? 0 : 1),
      render: (d) => (
        <span
          className={
            d.active
              ? 'inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700'
              : 'inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600'
          }
        >
          <span className="size-1.5 rounded-full bg-current opacity-70" />
          {d.active ? 'Ativo' : 'Inativo'}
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
        title="Motoristas"
        subtitle="Quem dirige, para medir produtividade e custo por motorista"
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
            Novo motorista
          </button>
        }
      />

      <DataTable
        rows={data ?? []}
        columns={columns}
        getRowId={(d) => d.id}
        loading={isLoading}
        error={isError}
        onRetry={() => refetch()}
        search={{
          placeholder: 'Buscar por nome ou telefone...',
          getText: (d) => `${d.name} ${d.phone ?? ''} ${d.cpf ?? ''}`,
        }}
        empty={
          <EmptyState
            icon={Users}
            title="Nenhum motorista cadastrado."
            description="Se você mesmo dirige, cadastre-se aqui para separar o custo do seu trabalho."
            action={
              <button
                type="button"
                onClick={() => {
                  setEditing(undefined)
                  setFormOpen(true)
                }}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                Cadastrar motorista
              </button>
            }
          />
        }
        rowActions={(driver) => (
          <>
            <button
              type="button"
              aria-label={`Editar ${driver.name}`}
              onClick={() => {
                setEditing(driver)
                setFormOpen(true)
              }}
              className={iconButton}
            >
              <Pencil className="size-4" />
            </button>
            <button
              type="button"
              aria-label={`Excluir ${driver.name}`}
              onClick={() => {
                setDeleteError(null)
                setDeleting(driver)
              }}
              className={`${iconButton} hover:text-danger`}
            >
              <Trash2 className="size-4" />
            </button>
          </>
        )}
      />

      <DriverFormModal open={formOpen} driver={editing} onClose={() => setFormOpen(false)} />

      <DriverTripsModal driver={viewing} onClose={() => setViewing(null)} />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={remove.isPending}
        title="Excluir motorista"
        message={
          deleteError ??
          `Excluir “${deleting?.name}” em definitivo? Viagens e despesas já lançadas continuam existindo, mas ficam sem motorista. Para apenas tirar da escala, prefira marcar como inativo.`
        }
      />
    </>
  )
}
