import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Field, FormActions, FormError, inputClass } from '@/components/ui/form'
import { KIND_LABEL } from '@/constants/categories'
import { firestoreErrorMessage } from '@/firebase/errors'
import { requiredText } from '@/lib/validation'
import { slugify } from './categoryService'
import { useSaveCategory } from './useCategories'
import type { ExpenseCategory, ExpenseCategoryKind } from '@/types'

const KIND_HELP: Record<ExpenseCategoryKind, string> = {
  operational: 'Custo que só existe quando o caminhão roda: diesel, pedágio, motorista.',
  fixed: 'Sai todo mês mesmo com o caminhão parado: financiamento, seguro, IPVA.',
  extra: 'Fora da operação normal: multa, ferramenta, imposto avulso.',
}

const schema = z.object({
  name: requiredText('Informe o nome da categoria.', 60),
  kind: z.enum(['operational', 'fixed', 'extra']),
  color: z.string(),
  active: z.boolean(),
})

type FormValues = z.input<typeof schema>

export function CategoryFormModal({
  open,
  category,
  onClose,
}: {
  open: boolean
  category?: ExpenseCategory
  onClose: () => void
}) {
  const save = useSaveCategory()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const kind = watch('kind')

  useEffect(() => {
    if (!open) return
    setFormError(null)
    reset({
      name: category?.name ?? '',
      kind: category?.kind ?? 'operational',
      color: category?.color ?? '#64748B',
      active: category?.active ?? true,
    })
  }, [open, category, reset])

  const onSubmit = handleSubmit(async (raw) => {
    const values = schema.parse(raw)
    setFormError(null)

    try {
      await save.mutateAsync({
        id: category?.id,
        data: {
          name: values.name,
          slug: category?.slug ?? slugify(values.name),
          kind: values.kind,
          color: values.color,
          icon: category?.icon,
          active: values.active,
          // Categoria criada pelo usuario nunca vira de sistema — e o que
          // permite excluí-la depois (§17).
          isSystem: category?.isSystem ?? false,
        },
      })
      onClose()
    } catch (error) {
      setFormError(firestoreErrorMessage(error))
    }
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={category ? 'Editar categoria' : 'Nova categoria'}
      description="O tipo define em qual bloco do resumo o gasto entra."
      footer={
        <FormActions onCancel={onClose} submitting={isSubmitting} formId="category-form" />
      }
    >
      <form id="category-form" onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field label="Nome" required error={errors.name?.message}>
          <input
            {...register('name')}
            className={inputClass}
            placeholder="Lavagem"
            autoFocus
          />
        </Field>

        <Field
          label="Tipo"
          required
          error={errors.kind?.message}
          hint={kind ? KIND_HELP[kind] : undefined}
        >
          <select {...register('kind')} className={inputClass}>
            {(Object.keys(KIND_LABEL) as ExpenseCategoryKind[]).map((value) => (
              <option key={value} value={value}>
                {KIND_LABEL[value]}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Cor" hint="Usada nos gráficos e nas listas de despesa.">
          <input
            {...register('color')}
            type="color"
            className="h-11 w-20 cursor-pointer rounded-xl border border-line bg-surface p-1"
          />
        </Field>

        <label className="flex items-center gap-2.5">
          <input
            {...register('active')}
            type="checkbox"
            className="size-4 rounded border-line accent-primary"
          />
          <span className="text-sm text-ink">
            Categoria ativa
            <span className="ml-1.5 text-muted">
              — inativas somem do formulário, mas os lançamentos antigos continuam
            </span>
          </span>
        </label>

        {category?.isSystem && (
          <p className="rounded-lg bg-background px-3 py-2 text-xs text-muted">
            Categoria padrão do sistema. Pode ser renomeada e desativada, mas não
            excluída — lançamentos antigos dependem dela.
          </p>
        )}

        <FormError message={formError} />
      </form>
    </Modal>
  )
}
