import { useState } from 'react'
import { Building2, Pencil, Plus, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { ConfirmDialog } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/states'
import { firestoreErrorMessage } from '@/firebase/errors'
import { formatDocument } from '@/lib/validation'
import { ClientFormModal } from './ClientFormModal'
import { useClients, useDeleteClient } from './useClients'
import type { Client } from '@/types'

const iconButton =
  'grid size-8 place-items-center rounded-lg text-muted hover:bg-background hover:text-ink'

export function ClientsPage() {
  const { data, isLoading, isError, refetch } = useClients()
  const remove = useDeleteClient()

  const [editing, setEditing] = useState<Client | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [deleting, setDeleting] = useState<Client | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const columns: Column<Client>[] = [
    {
      key: 'name',
      header: 'Cliente',
      sortValue: (c) => c.name,
      render: (c) => <span className="font-medium text-ink">{c.name}</span>,
    },
    {
      key: 'document',
      header: 'CPF / CNPJ',
      hideBelow: 900,
      render: (c) => <span className="tabular">{formatDocument(c.document)}</span>,
    },
    {
      key: 'location',
      header: 'Cidade',
      sortValue: (c) => c.city,
      render: (c) =>
        c.city ? `${c.city}${c.state ? ` — ${c.state}` : ''}` : c.state ? c.state : '—',
    },
    {
      key: 'phone',
      header: 'Telefone',
      hideBelow: 900,
      render: (c) => c.phone ?? '—',
    },
    {
      key: 'email',
      header: 'E-mail',
      hideBelow: 1100,
      render: (c) => c.email ?? '—',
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
        title="Clientes"
        subtitle="Quem paga os fretes — usado para agrupar receitas e viagens"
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
            Novo cliente
          </button>
        }
      />

      <DataTable
        rows={data ?? []}
        columns={columns}
        getRowId={(c) => c.id}
        loading={isLoading}
        error={isError}
        onRetry={() => refetch()}
        search={{
          placeholder: 'Buscar por nome ou cidade...',
          getText: (c) => `${c.name} ${c.city ?? ''} ${c.document ?? ''} ${c.email ?? ''}`,
        }}
        empty={
          <EmptyState
            icon={Building2}
            title="Nenhum cliente cadastrado."
            description="Cadastre quem contrata os fretes para saber qual cliente dá mais lucro."
            action={
              <button
                type="button"
                onClick={() => {
                  setEditing(undefined)
                  setFormOpen(true)
                }}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                Cadastrar cliente
              </button>
            }
          />
        }
        rowActions={(client) => (
          <>
            <button
              type="button"
              aria-label={`Editar ${client.name}`}
              onClick={() => {
                setEditing(client)
                setFormOpen(true)
              }}
              className={iconButton}
            >
              <Pencil className="size-4" />
            </button>
            <button
              type="button"
              aria-label={`Excluir ${client.name}`}
              onClick={() => {
                setDeleteError(null)
                setDeleting(client)
              }}
              className={`${iconButton} hover:text-danger`}
            >
              <Trash2 className="size-4" />
            </button>
          </>
        )}
      />

      <ClientFormModal open={formOpen} client={editing} onClose={() => setFormOpen(false)} />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={remove.isPending}
        title="Excluir cliente"
        message={
          deleteError ??
          `Excluir “${deleting?.name}” em definitivo? Viagens e receitas já lançadas continuam existindo, mas ficam sem cliente.`
        }
      />
    </>
  )
}
