import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import {
  Field,
  FormActions,
  FormError,
  FormGrid,
  inputClass,
} from '@/components/ui/form'
import { firestoreErrorMessage } from '@/firebase/errors'
import {
  optionalNumberText,
  optionalText,
  plateField,
  requiredText,
  toNumber,
} from '@/lib/validation'
import { useSaveVehicle } from './useVehicles'
import type { Vehicle } from '@/types'

const MAX_YEAR = new Date().getFullYear() + 1
const plateInputClass = `${inputClass} uppercase`

const schema = z.object({
  name: requiredText('Informe um nome para identificar o veículo.'),
  plate: plateField,
  brand: optionalText,
  model: optionalText,
  year: optionalNumberText(`Informe um ano entre 1950 e ${MAX_YEAR}.`, {
    min: 1950,
    max: MAX_YEAR,
  }),
  currentOdometerKm: optionalNumberText('Quilometragem inválida.', { min: 0 }),
  active: z.boolean(),
  notes: optionalText,
})

type FormValues = z.input<typeof schema>

export function VehicleFormModal({
  open,
  vehicle,
  onClose,
}: {
  open: boolean
  /** undefined = criar; preenchido = editar */
  vehicle?: Vehicle
  onClose: () => void
}) {
  const save = useSaveVehicle()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  // Repovoa ao abrir: sem isto o modal reaproveita os valores do registro anterior.
  useEffect(() => {
    if (!open) return
    setFormError(null)
    reset({
      name: vehicle?.name ?? '',
      plate: vehicle?.plate ?? '',
      brand: vehicle?.brand ?? '',
      model: vehicle?.model ?? '',
      year: vehicle?.year ? String(vehicle.year) : '',
      currentOdometerKm: vehicle?.currentOdometerKm
        ? String(vehicle.currentOdometerKm)
        : '',
      active: vehicle?.active ?? true,
      notes: vehicle?.notes ?? '',
    })
  }, [open, vehicle, reset])

  const onSubmit = handleSubmit(async (raw) => {
    const values = schema.parse(raw)
    setFormError(null)

    try {
      await save.mutateAsync({
        id: vehicle?.id,
        data: {
          name: values.name,
          plate: values.plate,
          brand: values.brand,
          model: values.model,
          year: toNumber(values.year),
          currentOdometerKm: toNumber(values.currentOdometerKm),
          active: values.active,
          notes: values.notes,
        },
      })
      onClose()
    } catch (error) {
      // §46 — o modal fica aberto com tudo preenchido para tentar de novo.
      setFormError(firestoreErrorMessage(error))
    }
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={vehicle ? 'Editar veículo' : 'Novo veículo'}
      description={
        vehicle ? undefined : 'Só nome e placa são obrigatórios. O resto pode vir depois.'
      }
      size="lg"
      footer={
        <FormActions onCancel={onClose} submitting={isSubmitting} formId="vehicle-form" />
      }
    >
      <form id="vehicle-form" onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormGrid>
          <Field label="Nome" required error={errors.name?.message}>
            <input
              {...register('name')}
              className={inputClass}
              placeholder="Scania R450"
              autoFocus
            />
          </Field>

          <Field
            label="Placa"
            required
            error={errors.plate?.message}
            hint="Formato antigo (ABC-1234) ou Mercosul (ABC1D23)."
          >
            <input
              {...register('plate')}
              className={plateInputClass}
              placeholder="ABC1D23"
              autoCapitalize="characters"
            />
          </Field>

          <Field label="Marca" error={errors.brand?.message}>
            <input {...register('brand')} className={inputClass} placeholder="Scania" />
          </Field>

          <Field label="Modelo" error={errors.model?.message}>
            <input {...register('model')} className={inputClass} placeholder="R450 A6x2" />
          </Field>

          <Field label="Ano" error={errors.year?.message}>
            <input
              {...register('year')}
              type="number"
              inputMode="numeric"
              className={inputClass}
              placeholder="2021"
            />
          </Field>

          <Field
            label="Quilometragem atual"
            error={errors.currentOdometerKm?.message}
            hint="Usada para alertar manutenção preventiva."
          >
            <input
              {...register('currentOdometerKm')}
              type="number"
              inputMode="numeric"
              className={inputClass}
              placeholder="487320"
            />
          </Field>
        </FormGrid>

        <Field label="Observações" error={errors.notes?.message}>
          <textarea {...register('notes')} rows={3} className={inputClass} />
        </Field>

        <label className="flex items-center gap-2.5">
          <input
            {...register('active')}
            type="checkbox"
            className="size-4 rounded border-line accent-primary"
          />
          <span className="text-sm text-ink">
            Veículo ativo
            <span className="ml-1.5 text-muted">— inativos somem dos seletores</span>
          </span>
        </label>

        <FormError message={formError} />
      </form>
    </Modal>
  )
}
