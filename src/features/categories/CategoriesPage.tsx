import { useState } from 'react'
import { Pencil, Plus, Tags, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { ConfirmDialog } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/states'
import { KIND_LABEL } from '@/constants/categories'
import { firestoreErrorMessage } from '@/firebase/errors'
import { CategoryFormModal } from './CategoryFormModal'
import { useCategories, useDeleteCategory } from './useCategories'
import type { ExpenseCategory, ExpenseCategoryKind } from '@/types'

const iconButton =
  'grid size-8 place-items-center rounded-lg text-muted hover:bg-background hover:text-ink'

const KIND_STYLE: Record<ExpenseCategoryKind, string> = {
  operational: 'bg-blue-50 text-blue-700',
  fixed: 'bg-violet-50 text-violet-700',
  extra: 'bg-amber-50 text-amber-700',
}

export function CategoriesPage() {
  const { data, isLoading, isError, refetch } = useCategories()
  const remove = useDeleteCategory()

  const [editing, setEditing] = useState<ExpenseCategory | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [deleting, setDeleting] = useState<ExpenseCategory | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const columns: Column<ExpenseCategory>[] = [
    {
      key: 'name',
      header: 'Categoria',
      sortValue: (c) => c.name,
      render: (c) => (
        <span className="flex items-center gap-2.5">
          <span
            className="size-3 shrink-0 rounded-full"
            style={{ background: c.color ?? '#94A3B8' }}
          />
          <span className="font-medium text-ink">{c.name}</span>
          {c.isSystem && (
            <span className="rounded-md bg-background px-1.5 py-0.5 text-[10px] font-semibold text-muted uppercase">
              padrão
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'kind',
      header: 'Tipo',
      sortValue: (c) => c.kind,
      render: (c) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${KIND_STYLE[c.kind]}`}
        >
          {KIND_LABEL[c.kind]}
        </span>
      ),
    },
    {
      key: 'slug',
      header: 'Identificador',
      hideBelow: 1100,
      render: (c) => <span className="font-mono text-xs text-muted">{c.slug}</span>,
    },
    {
      key: 'active',
      header: 'Status',
      sortValue: (c) => (c.active ? 0 : 1),
      render: (c) => (
        <span
          className={
            c.active
              ? 'inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700'
              : 'inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600'
          }
        >
          <span className="size-1.5 rounded-full bg-current opacity-70" />
          {c.active ? 'Ativa' : 'Inativa'}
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
        title="Categorias"
        subtitle="O tipo da categoria é o que separa custo operacional, fixo e extra no resumo"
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
            Nova categoria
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
        pageSize={20}
        search={{
          placeholder: 'Buscar categoria...',
          getText: (c) => `${c.name} ${c.slug}`,
        }}
        empty={
          <EmptyState
            icon={Tags}
            title="Nenhuma categoria cadastrada."
            description="As 15 categorias padrão são criadas junto com a empresa. Se a lista está vazia, rode o script de bootstrap."
          />
        }
        rowActions={(category) => (
          <>
            <button
              type="button"
              aria-label={`Editar ${category.name}`}
              onClick={() => {
                setEditing(category)
                setFormOpen(true)
              }}
              className={iconButton}
            >
              <Pencil className="size-4" />
            </button>
            {/* §17 — categoria de sistema não se exclui, só se desativa */}
            {!category.isSystem && (
              <button
                type="button"
                aria-label={`Excluir ${category.name}`}
                onClick={() => {
                  setDeleteError(null)
                  setDeleting(category)
                }}
                className={`${iconButton} hover:text-danger`}
              >
                <Trash2 className="size-4" />
              </button>
            )}
          </>
        )}
      />

      <CategoryFormModal
        open={formOpen}
        category={editing}
        onClose={() => setFormOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={remove.isPending}
        title="Excluir categoria"
        message={
          deleteError ??
          `Excluir “${deleting?.name}” em definitivo? Despesas já lançadas nela continuam somando no total de gastos, mas passam a aparecer como "Sem categoria". Para tirar do formulário sem mexer no histórico, prefira desativar.`
        }
      />
    </>
  )
}
