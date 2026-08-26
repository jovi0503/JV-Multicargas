import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Field, FormActions, FormError, FormGrid, inputClass } from '@/components/ui/form'
import { MoneyInput } from '@/components/ui/MoneyInput'
import { firestoreErrorMessage } from '@/firebase/errors'
import { useAllTrips } from '@/features/trips/useTrips'
import { useVehicles } from '@/features/vehicles/useVehicles'
import { toDateKey } from '@/lib/date'
import { formatCurrency } from '@/lib/format'
import {
  optionalNumberText,
  optionalText,
  requiredDateKey,
  requiredMoneyCents,
  toNumber,
} from '@/lib/validation'
import { pricePerLiterCents } from './fuelService'
import { useDieselCategoryId, useSaveFuelLog } from './useFuelLogs'
import type { FuelLog } from '@/types'

const schema = z.object({
  dateKey: requiredDateKey(),
  vehicleId: z.string().trim().min(1, 'Escolha o veículo abastecido.'),
  tripId: z.string().optional(),
  stationName: optionalText,
  odometerKm: optionalNumberText('Odômetro inválido.', { min: 0 }),
  liters: z
    .string()
    .trim()
    .refine((value) => {
      const parsed = Number(value)
      return Boolean(value) && Number.isFinite(parsed) && parsed > 0
    }, 'Informe quantos litros.'),
  totalAmountCents: requiredMoneyCents('Informe o valor pago.'),
  fullTank: z.boolean(),
})

type FormValues = z.input<typeof schema>

export function FuelFormModal({
  open,
  fuelLog,
  onClose,
}: {
  open: boolean
  fuelLog?: FuelLog
  onClose: () => void
}) {
  const save = useSaveFuelLog()
  const dieselCategoryId = useDieselCategoryId()
  const { data: vehicles } = useVehicles()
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

  const liters = Number(watch('liters'))
  const total = watch('totalAmountCents')
  const derivedPrice =
    Number.isFinite(liters) && liters > 0 && typeof total === 'number'
      ? pricePerLiterCents({ liters, totalAmountCents: total })
      : null

  useEffect(() => {
    if (!open) return
    setFormError(null)
    reset({
      dateKey: fuelLog?.dateKey ?? toDateKey(new Date()),
      vehicleId: fuelLog?.vehicleId ?? '',
      tripId: fuelLog?.tripId ?? '',
      stationName: fuelLog?.stationName ?? '',
      odometerKm: fuelLog?.odometerKm ? String(fuelLog.odometerKm) : '',
      liters: fuelLog?.liters ? String(fuelLog.liters) : '',
      totalAmountCents: fuelLog?.totalAmountCents,
      fullTank: fuelLog?.fullTank ?? true,
    })
  }, [open, fuelLog, reset])

  const onSubmit = handleSubmit(async (raw) => {
    const values = schema.parse(raw)
    setFormError(null)

    try {
      await save.mutateAsync({
        existing: fuelLog,
        input: {
          dateKey: values.dateKey,
          vehicleId: values.vehicleId,
          tripId: values.tripId || undefined,
          stationName: values.stationName,
          odometerKm: toNumber(values.odometerKm),
          liters: Number(values.liters),
          totalAmountCents: values.totalAmountCents,
          fullTank: values.fullTank,
        },
      })
      onClose()
    } catch (error) {
      setFormError(
        error instanceof Error && error.message === 'categoria-diesel-ausente'
          ? 'A categoria Diesel não existe mais. Recrie-a em Categorias antes de registrar abastecimentos.'
          : firestoreErrorMessage(error)
      )
    }
  })

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={fuelLog ? 'Editar abastecimento' : 'Novo abastecimento'}
      description="O valor entra automaticamente como despesa de Diesel — não lance a despesa também."
      size="lg"
      footer={<FormActions onCancel={onClose} submitting={isSubmitting} formId="fuel-form" />}
    >
      <form id="fuel-form" onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormGrid>
          <Field label="Data" required error={errors.dateKey?.message}>
            <input {...register('dateKey')} type="date" className={inputClass} />
          </Field>

          <Field label="Veículo" required error={errors.vehicleId?.message}>
            <select {...register('vehicleId')} className={inputClass}>
              <option value="">Escolha o veículo</option>
              {(vehicles ?? [])
                .filter((vehicle) => vehicle.active || vehicle.id === fuelLog?.vehicleId)
                .map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicle.name}
                  </option>
                ))}
            </select>
          </Field>

          <Field label="Litros" required error={errors.liters?.message}>
            <input
              {...register('liters')}
              type="number"
              step="0.01"
              inputMode="decimal"
              className={inputClass}
              placeholder="257,45"
            />
          </Field>

          <Field
            label="Valor pago"
            required
            error={errors.totalAmountCents?.message}
            hint={
              derivedPrice !== null
                ? `${formatCurrency(derivedPrice)} por litro`
                : 'O preço por litro é calculado a partir daqui.'
            }
          >
            <Controller
              name="totalAmountCents"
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

          <Field label="Posto" error={errors.stationName?.message}>
            <input {...register('stationName')} className={inputClass} placeholder="Posto Graal" />
          </Field>

          <Field
            label="Odômetro"
            error={errors.odometerKm?.message}
            hint="Necessário para calcular consumo real."
          >
            <input
              {...register('odometerKm')}
              type="number"
              inputMode="numeric"
              className={inputClass}
              placeholder="487320"
            />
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
        </FormGrid>

        <label className="flex items-center gap-2.5">
          <input
            {...register('fullTank')}
            type="checkbox"
            className="size-4 rounded border-line accent-primary"
          />
          <span className="text-sm text-ink">
            Encheu o tanque
            <span className="ml-1.5 text-muted">
              — só entre dois tanques cheios dá para medir consumo real
            </span>
          </span>
        </label>

        {!dieselCategoryId && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            A categoria Diesel não foi encontrada. Sem ela o abastecimento não vira
            despesa e o gasto some do lucro.
          </p>
        )}

        <FormError message={formError} />
      </form>
    </Modal>
  )
}
