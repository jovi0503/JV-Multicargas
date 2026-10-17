import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Field, FormActions, FormError, FormGrid, inputClass } from '@/components/ui/form'
import { MoneyInput } from '@/components/ui/MoneyInput'
import { firestoreErrorMessage } from '@/firebase/errors'
import { useVehicles } from '@/features/vehicles/useVehicles'
import { toDateKey } from '@/lib/date'
import {
  optionalDateKey,
  optionalNumberText,
  optionalText,
  requiredDateKey,
  requiredText,
  toNumber,
} from '@/lib/validation'
import { MAINTENANCE_TYPE_LABEL } from './maintenanceService'
import { useMaintenanceCategoryId, useSaveMaintenance } from './useMaintenance'
import type { MaintenanceRecord, MaintenanceType } from '@/types'

const schema = z.object({
  dateKey: requiredDateKey(),
  vehicleId: z.string().trim().min(1, 'Escolha o veículo.'),
  type: z.enum(['oleo', 'pneus', 'freios', 'suspensao', 'eletrica', 'motor', 'revisao', 'outros']),
  description: requiredText('Descreva o que foi feito.', 200),
  workshopName: optionalText,
  odometerKm: optionalNumberText('Odômetro inválido.', { min: 0 }),
  amountCents: z.number().int().positive().optional(),
  nextDueDateKey: optionalDateKey,
  nextDueOdometerKm: optionalNumberText('Quilometragem inválida.', { min: 0 }),
})

type FormValues = z.input<typeof schema>

export function MaintenanceFormModal({
  open,
  record,
  onClose,
}: {
  open: boolean
  record?: MaintenanceRecord
  onClose: () => void
}) {
  const save = useSaveMaintenance()
  const categoryId = useMaintenanceCategoryId()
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

  const amount = watch('amountCents')

  useEffect(() => {
    if (!open) return
    setFormError(null)
    reset({
      dateKey: record?.dateKey ?? toDateKey(new Date()),
      vehicleId: record?.vehicleId ?? '',
      type: record?.type ?? 'revisao',
      description: record?.description ?? '',
      workshopName: record?.workshopName ?? '',
      odometerKm: record?.odometerKm ? String(record.odometerKm) : '',
      amountCents: record?.amountCents,
      nextDueDateKey: record?.nextDueDateKey ?? '',
      nextDueOdometerKm: record?.nextDueOdometerKm ? String(record.nextDueOdometerKm) : '',
    })
  }, [open, record, reset])

  const onSubmit = handleSubmit(async (raw) => {
    const values = schema.parse(raw)
    setFormError(null)

    try {
      await save.mutateAsync({
        existing: record,
        input: {
          dateKey: values.dateKey,
          vehicleId: values.vehicleId,
          type: values.type,
          description: values.description,
          workshopName: values.workshopName,
          odometerKm: toNumber(values.odometerKm),
          amountCents: values.amountCents,
          nextDueDateKey: values.nextDueDateKey,
          nextDueOdometerKm: toNumber(values.nextDueOdometerKm),
        },
      })
      onClose()
    } catch (error) {
      setFormError(
        error instanceof Error && error.message === 'categoria-manutencao-ausente'
          ? 'A categoria Manutenção não existe mais. Recrie-a em Categorias antes de lançar valor.'
          : firestoreErrorMessage(error)
      )
    }
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={record?.id ? 'Editar manutenção' : record ? 'Completar manutenção' : 'Nova manutenção'}
      description="Com valor preenchido, vira despesa de Manutenção automaticamente."
      size="lg"
      footer={
        <FormActions onCancel={onClose} submitting={isSubmitting} formId="maintenance-form" />
      }
    >
      <form id="maintenance-form" onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormGrid>
          <Field label="Data" required error={errors.dateKey?.message}>
            <input {...register('dateKey')} type="date" className={inputClass} />
          </Field>

          <Field label="Veículo" required error={errors.vehicleId?.message}>
            <select {...register('vehicleId')} className={inputClass}>
              <option value="">Escolha o veículo</option>
              {(vehicles ?? [])
                .filter((vehicle) => vehicle.active || vehicle.id === record?.vehicleId)
                .map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicle.name}
                  </option>
                ))}
            </select>
          </Field>

          <Field label="Tipo" required error={errors.type?.message}>
            <select {...register('type')} className={inputClass}>
              {(Object.keys(MAINTENANCE_TYPE_LABEL) as MaintenanceType[]).map((value) => (
                <option key={value} value={value}>
                  {MAINTENANCE_TYPE_LABEL[value]}
                </option>
              ))}
            </select>
          </Field>

          <Field
            label="Valor"
            error={errors.amountCents?.message}
            hint={
              amount
                ? 'Vira despesa de Manutenção — não lance a despesa também.'
                : 'Em branco para serviço em garantia ou feito por você mesmo.'
            }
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
                  placeholder="Sem custo"
                />
              )}
            />
          </Field>
        </FormGrid>

        <Field label="Descrição" required error={errors.description?.message}>
          <input
            {...register('description')}
            className={inputClass}
            placeholder="Troca de óleo e filtros"
            autoFocus
          />
        </Field>

        <FormGrid>
          <Field label="Oficina" error={errors.workshopName?.message}>
            <input
              {...register('workshopName')}
              className={inputClass}
              placeholder="Diesel Center"
            />
          </Field>

          <Field label="Odômetro na manutenção" error={errors.odometerKm?.message}>
            <input
              {...register('odometerKm')}
              type="number"
              inputMode="numeric"
              className={inputClass}
              placeholder="487320"
            />
          </Field>
        </FormGrid>

        <fieldset className="rounded-xl border border-line p-4">
          <legend className="px-1.5 text-sm font-semibold text-ink">Próxima revisão</legend>
          <p className="mb-3 text-xs text-muted">
            Preencha um dos dois — o painel avisa quando chegar a data ou a
            quilometragem, o que vier primeiro.
          </p>
          <FormGrid>
            <Field label="Por data" error={errors.nextDueDateKey?.message}>
              <input {...register('nextDueDateKey')} type="date" className={inputClass} />
            </Field>

            <Field label="Por odômetro" error={errors.nextDueOdometerKm?.message}>
              <input
                {...register('nextDueOdometerKm')}
                type="number"
                inputMode="numeric"
                className={inputClass}
                placeholder="502320"
              />
            </Field>
          </FormGrid>
        </fieldset>

        {!categoryId && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            A categoria Manutenção não foi encontrada. Sem ela o valor não vira despesa.
          </p>
        )}

        <FormError message={formError} />
      </form>
    </Modal>
  )
}
