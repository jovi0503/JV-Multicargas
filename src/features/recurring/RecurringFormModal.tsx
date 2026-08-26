import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Field, FormActions, FormError, FormGrid, inputClass } from '@/components/ui/form'
import { MoneyInput } from '@/components/ui/MoneyInput'
import { KIND_LABEL } from '@/constants/categories'
import { firestoreErrorMessage } from '@/firebase/errors'
import { useCategories } from '@/features/categories/useCategories'
import { useVehicles } from '@/features/vehicles/useVehicles'
import { optionalText, requiredMoneyCents, requiredText } from '@/lib/validation'
import { toDateKey } from '@/lib/date'
import { monthKeyOf } from './recurringOccurrences'
import { useSaveRecurring } from './useRecurring'
import type { RecurringExpense } from '@/types'

const schema = z.object({
  name: requiredText('Informe um nome para a despesa.'),
  categoryId: z.string().trim().min(1, 'Escolha uma categoria.'),
  amountCents: requiredMoneyCents(),
  dueDay: z.coerce
    .number()
    .int('Informe um dia inteiro.')
    .min(1, 'O dia precisa estar entre 1 e 31.')
    .max(31, 'O dia precisa estar entre 1 e 31.'),
  startMonthKey: z.string().regex(/^\d{4}-\d{2}$/, 'Informe o mês inicial.'),
  vehicleId: z.string().optional(),
  vendorName: optionalText,
  notes: optionalText,
  active: z.boolean(),
})

type FormValues = z.input<typeof schema>

export function RecurringFormModal({
  open,
  recurring,
  onClose,
}: {
  open: boolean
  recurring?: RecurringExpense
  onClose: () => void
}) {
  const save = useSaveRecurring()
  const { data: categories } = useCategories()
  const { data: vehicles } = useVehicles()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const dueDay = Number(watch('dueDay'))

  useEffect(() => {
    if (!open) return
    setFormError(null)
    reset({
      name: recurring?.name ?? '',
      categoryId: recurring?.categoryId ?? '',
      amountCents: recurring?.amountCents,
      dueDay: recurring?.dueDay ?? 10,
      startMonthKey: recurring?.startMonthKey ?? monthKeyOf(toDateKey(new Date())),
      vehicleId: recurring?.vehicleId ?? '',
      vendorName: recurring?.vendorName ?? '',
      notes: recurring?.notes ?? '',
      active: recurring?.active ?? true,
    })
  }, [open, recurring, reset])

  const onSubmit = handleSubmit(async (raw) => {
    const values = schema.parse(raw)
    setFormError(null)

    try {
      await save.mutateAsync({
        id: recurring?.id,
        data: {
          name: values.name,
          categoryId: values.categoryId,
          amountCents: values.amountCents,
          dueDay: values.dueDay,
          startMonthKey: values.startMonthKey,
          vehicleId: values.vehicleId || undefined,
          vendorName: values.vendorName,
          notes: values.notes,
          active: values.active,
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
      title={recurring ? 'Editar despesa fixa' : 'Nova despesa fixa'}
      description={
        recurring ? undefined : 'Cadastre uma vez; ela passa a vencer todo mês.'
      }
      size="lg"
      footer={
        <FormActions onCancel={onClose} submitting={isSubmitting} formId="recurring-form" />
      }
    >
      <form id="recurring-form" onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field label="Nome" required error={errors.name?.message}>
          <input
            {...register('name')}
            className={inputClass}
            placeholder="Seguro do baú"
            autoFocus
          />
        </Field>

        <FormGrid>
          <Field label="Categoria" required error={errors.categoryId?.message}>
            <select {...register('categoryId')} className={inputClass}>
              <option value="">Escolha...</option>
              {(categories ?? [])
                .filter((c) => c.active || c.id === recurring?.categoryId)
                .map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name} · {KIND_LABEL[category.kind]}
                  </option>
                ))}
            </select>
          </Field>

          <Field
            label="Valor mensal"
            required
            error={errors.amountCents?.message}
            hint="Valor de referência; confirmado a cada pagamento."
          >
            <Controller
              name="amountCents"
              control={control}
              render={({ field }) => (
                <MoneyInput
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  className={inputClass}
                />
              )}
            />
          </Field>

          <Field
            label="Dia do vencimento"
            required
            error={errors.dueDay?.message}
            hint={
              dueDay > 28
                ? 'Em meses curtos, vence no último dia.'
                : 'Todo mês nesse dia.'
            }
          >
            <input
              {...register('dueDay')}
              type="number"
              inputMode="numeric"
              min={1}
              max={31}
              className={inputClass}
            />
          </Field>

          <Field
            label="Vence desde"
            required
            error={errors.startMonthKey?.message}
            hint="Meses anteriores não são cobrados."
          >
            <input {...register('startMonthKey')} type="month" className={inputClass} />
          </Field>

          <Field label="Fornecedor" error={errors.vendorName?.message}>
            <input {...register('vendorName')} className={inputClass} placeholder="Porto Seguro" />
          </Field>

          <Field label="Veículo" error={errors.vehicleId?.message}>
            <select {...register('vehicleId')} className={inputClass}>
              <option value="">Nenhum</option>
              {(vehicles ?? [])
                .filter((v) => v.active || v.id === recurring?.vehicleId)
                .map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicle.name}
                  </option>
                ))}
            </select>
          </Field>
        </FormGrid>

        <Field label="Observações" error={errors.notes?.message}>
          <textarea {...register('notes')} rows={2} className={inputClass} />
        </Field>

        <label className="flex items-center gap-2.5">
          <input
            {...register('active')}
            type="checkbox"
            className="size-4 rounded border-line accent-primary"
          />
          <span className="text-sm text-ink">
            Ativa
            <span className="ml-1.5 text-muted">
              — desativar para de cobrar daqui pra frente; os meses já pagos continuam
            </span>
          </span>
        </label>

        <FormError message={formError} />
      </form>
    </Modal>
  )
}
