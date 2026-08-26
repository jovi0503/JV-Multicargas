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
import { useDrivers } from '@/features/drivers/useDrivers'
import { useVehicles } from '@/features/vehicles/useVehicles'
import { useAllTrips } from '@/features/trips/useTrips'
import { toDateKey } from '@/lib/date'
import { optionalText, requiredDateKey, requiredMoneyCents } from '@/lib/validation'
import { useSaveExpense } from './useExpenses'
import type { Expense, ExpenseCategoryKind } from '@/types'

const schema = z.object({
  dateKey: requiredDateKey(),
  categoryId: z.string().trim().min(1, 'Escolha uma categoria.'),
  amountCents: requiredMoneyCents(),
  description: optionalText,
  vendorName: optionalText,
  tripId: z.string().optional(),
  vehicleId: z.string().optional(),
  driverId: z.string().optional(),
  notes: optionalText,
})

type FormValues = z.input<typeof schema>

export function ExpenseFormModal({
  open,
  expense,
  defaultTripId,
  onClose,
}: {
  open: boolean
  expense?: Expense
  /** Pre-seleciona a viagem — usado pelo botao de adicionar do detalhe. */
  defaultTripId?: string
  onClose: () => void
}) {
  const save = useSaveExpense()
  const { data: categories } = useCategories()
  const { data: vehicles } = useVehicles()
  const { data: drivers } = useDrivers()
  const { data: trips } = useAllTrips()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const categoryId = watch('categoryId')
  const kind = categories?.find((c) => c.id === categoryId)?.kind

  useEffect(() => {
    if (!open) return
    setFormError(null)
    reset({
      dateKey: expense?.dateKey ?? toDateKey(new Date()),
      categoryId: expense?.categoryId ?? '',
      amountCents: expense?.amountCents,
      description: expense?.description ?? '',
      vendorName: expense?.vendorName ?? '',
      tripId: expense?.tripId ?? defaultTripId ?? '',
      vehicleId: expense?.vehicleId ?? '',
      driverId: expense?.driverId ?? '',
      notes: expense?.notes ?? '',
    })
  }, [open, expense, defaultTripId, reset])

  const onSubmit = handleSubmit(async (raw) => {
    const values = schema.parse(raw)
    setFormError(null)

    try {
      await save.mutateAsync({
        id: expense?.id,
        data: {
          dateKey: values.dateKey,
          categoryId: values.categoryId,
          amountCents: values.amountCents,
          description: values.description,
          vendorName: values.vendorName,
          tripId: values.tripId || undefined,
          vehicleId: values.vehicleId || undefined,
          driverId: values.driverId || undefined,
          notes: values.notes,
        },
      })
      onClose()
    } catch (error) {
      setFormError(firestoreErrorMessage(error))
    }
  })

  // §17 — categoria inativa some do formulário, mas continua selecionável se
  // for a da despesa sendo editada; senão o campo apareceria vazio.
  const options = (categories ?? []).filter(
    (category) => category.active || category.id === expense?.categoryId
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={expense ? 'Editar despesa' : 'Nova despesa'}
      description={
        expense ? undefined : 'Data, categoria e valor bastam — o resto é opcional.'
      }
      size="lg"
      footer={
        <FormActions onCancel={onClose} submitting={isSubmitting} formId="expense-form" />
      }
    >
      <form id="expense-form" onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormGrid>
          <Field label="Data" required error={errors.dateKey?.message}>
            <input {...register('dateKey')} type="date" className={inputClass} />
          </Field>

          <Field label="Valor" required error={errors.amountCents?.message}>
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
                  autoFocus
                />
              )}
            />
          </Field>
        </FormGrid>

        <Field
          label="Categoria"
          required
          error={errors.categoryId?.message}
          hint={kind ? `Entra no resumo como custo ${KIND_LABEL[kind].toLowerCase()}.` : undefined}
        >
          <select {...register('categoryId')} className={inputClass}>
            <option value="">Escolha uma categoria</option>
            {(['operational', 'fixed', 'extra'] as ExpenseCategoryKind[]).map((group) => {
              const inGroup = options.filter((category) => category.kind === group)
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
        </Field>

        <Field label="Descrição" error={errors.description?.message}>
          <input
            {...register('description')}
            className={inputClass}
            placeholder="Abastecimento na BR-324"
          />
        </Field>

        <FormGrid>
          <Field label="Fornecedor" error={errors.vendorName?.message}>
            <input {...register('vendorName')} className={inputClass} placeholder="Posto Graal" />
          </Field>

          <Field label="Viagem" error={errors.tripId?.message}>
            <select {...register('tripId')} className={inputClass}>
              <option value="">Nenhuma</option>
              {(trips ?? []).map((trip) => (
                <option key={trip.id} value={trip.id}>
                  {trip.code} — {trip.name ?? trip.destination ?? trip.routeLabel ?? 'sem rota'}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Veículo" error={errors.vehicleId?.message}>
            <select {...register('vehicleId')} className={inputClass}>
              <option value="">Nenhum</option>
              {(vehicles ?? [])
                .filter((vehicle) => vehicle.active || vehicle.id === expense?.vehicleId)
                .map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicle.name}
                  </option>
                ))}
            </select>
          </Field>

          <Field label="Motorista" error={errors.driverId?.message}>
            <select {...register('driverId')} className={inputClass}>
              <option value="">Nenhum</option>
              {(drivers ?? [])
                .filter((driver) => driver.active || driver.id === expense?.driverId)
                .map((driver) => (
                  <option key={driver.id} value={driver.id}>
                    {driver.name}
                  </option>
                ))}
            </select>
          </Field>
        </FormGrid>

        <Field label="Observações" error={errors.notes?.message}>
          <textarea {...register('notes')} rows={2} className={inputClass} />
        </Field>

        <FormError message={formError} />
      </form>
    </Modal>
  )
}
