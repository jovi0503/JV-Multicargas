import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Field, FormActions, FormError, FormGrid, inputClass } from '@/components/ui/form'
import { MoneyInput } from '@/components/ui/MoneyInput'
import { firestoreErrorMessage } from '@/firebase/errors'
import { useClients } from '@/features/clients/useClients'
import { useVehicles } from '@/features/vehicles/useVehicles'
import { useAllTrips } from '@/features/trips/useTrips'
import { toDateKey } from '@/lib/date'
import {
  optionalDateKey,
  optionalText,
  requiredDateKey,
  requiredMoneyCents,
} from '@/lib/validation'
import { REVENUE_STATUS } from '@/constants/status'
 import { useSaveRevenue } from './useRevenues'
import type { Revenue, RevenueStatus } from '@/types'

const schema = z.object({
  dateKey: requiredDateKey(),
  amountCents: requiredMoneyCents(),
  description: optionalText,
  clientId: z.string().optional(),
  tripId: z.string().optional(),
  vehicleId: z.string().optional(),
  status: z.enum(['pending', 'received', 'overdue', 'canceled']),
  receivedAtKey: optionalDateKey,
})

type FormValues = z.input<typeof schema>

export function RevenueFormModal({
  open,
  revenue,
  defaultTripId,
  onClose,
}: {
  open: boolean
  revenue?: Revenue
  /** Pre-seleciona a viagem — usado pelo botao de adicionar do detalhe. */
  defaultTripId?: string
  onClose: () => void
}) {
  const save = useSaveRevenue()
  const { data: clients } = useClients()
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

  const status = watch('status')

  useEffect(() => {
    if (!open) return
    setFormError(null)
    reset({
      dateKey: revenue?.dateKey ?? toDateKey(new Date()),
      amountCents: revenue?.amountCents,
      description: revenue?.description ?? '',
      clientId: revenue?.clientId ?? '',
      tripId: revenue?.tripId ?? defaultTripId ?? '',
      vehicleId: revenue?.vehicleId ?? '',
      status: revenue?.status ?? 'received',
      receivedAtKey: revenue?.receivedAtKey ?? '',
    })
  }, [open, revenue, defaultTripId, reset])

  const onSubmit = handleSubmit(async (raw) => {
    const values = schema.parse(raw)
    setFormError(null)

    try {
      await save.mutateAsync({
        id: revenue?.id,
        data: {
          dateKey: values.dateKey,
          amountCents: values.amountCents,
          description: values.description,
          clientId: values.clientId || undefined,
          tripId: values.tripId || undefined,
          vehicleId: values.vehicleId || undefined,
          status: values.status,
          // Recebida sem data informada assume a data do lançamento.
          receivedAtKey:
            values.status === 'received'
              ? (values.receivedAtKey ?? values.dateKey)
              : undefined,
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
      title={revenue ? 'Editar receita' : 'Nova receita'}
      description={revenue ? undefined : 'Data e valor bastam. O resto é opcional.'}
      size="lg"
      footer={
        <FormActions onCancel={onClose} submitting={isSubmitting} formId="revenue-form" />
      }
    >
      <form id="revenue-form" onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormGrid>
          <Field label="Data" required error={errors.dateKey?.message}>
            {/* type=date ja devolve YYYY-MM-DD, que e exatamente o dateKey */}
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

        <Field label="Descrição" error={errors.description?.message}>
          <input
            {...register('description')}
            className={inputClass}
            placeholder="Frete Salvador → Itaberaba"
          />
        </Field>

        <FormGrid>
          <Field label="Cliente" error={errors.clientId?.message}>
            <select {...register('clientId')} className={inputClass}>
              <option value="">Nenhum</option>
              {(clients ?? []).map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                </option>
              ))}
            </select>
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
                .filter((vehicle) => vehicle.active || vehicle.id === revenue?.vehicleId)
                .map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicle.name}
                  </option>
                ))}
            </select>
          </Field>

          <Field label="Situação" required error={errors.status?.message}>
            <select {...register('status')} className={inputClass}>
              {(Object.keys(REVENUE_STATUS) as RevenueStatus[]).map((value) => (
                <option key={value} value={value}>
                  {REVENUE_STATUS[value].label}
                </option>
              ))}
            </select>
          </Field>

          {status === 'received' && (
            <Field
              label="Recebida em"
              error={errors.receivedAtKey?.message}
              hint="Em branco assume a data do lançamento."
            >
              <input {...register('receivedAtKey')} type="date" className={inputClass} />
            </Field>
          )}
        </FormGrid>

        {status === 'canceled' && (
          <p className="rounded-lg bg-background px-3 py-2 text-xs text-muted">
            Receita cancelada não entra no faturamento nem no lucro do período (§26).
          </p>
        )}

        <FormError message={formError} />
      </form>
    </Modal>
  )
}
