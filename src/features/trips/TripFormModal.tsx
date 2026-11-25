import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Field, FormActions, FormError, FormGrid, inputClass } from '@/components/ui/form'
import { MoneyInput } from '@/components/ui/MoneyInput'
import { formatCurrency, formatKm } from '@/lib/format'
import { TRIP_STATUS } from '@/constants/status'
import { firestoreErrorMessage } from '@/firebase/errors'
import { useClients } from '@/features/clients/useClients'
import { useDrivers } from '@/features/drivers/useDrivers'
import { useVehicles } from '@/features/vehicles/useVehicles'
import { toDateKey } from '@/lib/date'
import {
  optionalDateKey,
  optionalNumberText,
  optionalText,
  requiredDateKey,
  toNumber,
} from '@/lib/validation'
import { nextTripCode } from './tripService'
import { useSaveTrip } from './useTrips'
import type { Trip, TripStatus } from '@/types'

const schema = z
  .object({
    name: optionalText,
    startDateKey: requiredDateKey('Informe a data de início.'),
    endDateKey: optionalDateKey,
    origin: optionalText,
    destination: optionalText,
    routeLabel: optionalText,
    clientId: z.string().optional(),
    vehicleId: z.string().optional(),
    driverId: z.string().optional(),
    distanceKm: optionalNumberText('Quilometragem inválida.', { min: 0 }),
    workedHours: optionalNumberText('Horas inválidas.', { min: 0, max: 24 * 60 }),
    weightTons: optionalNumberText('Toneladas inválidas.', { min: 0 }),
    maintenanceReservePerKmCents: z.number().int().min(0).optional(),
    status: z.enum(['planned', 'in_progress', 'completed', 'day_off', 'canceled']),
    notes: optionalText,
  })
  .refine((values) => !values.endDateKey || values.endDateKey >= values.startDateKey, {
    message: 'O término não pode ser antes do início.',
    path: ['endDateKey'],
  })

type FormValues = z.input<typeof schema>

export function TripFormModal({
  open,
  trip,
  existingTrips = [],
  onClose,
}: {
  open: boolean
  trip?: Trip
  /** Só para gerar o próximo código na criação. */
  existingTrips?: Trip[]
  onClose: () => void
}) {
  const save = useSaveTrip()
  const { data: vehicles } = useVehicles()
  const { data: drivers } = useDrivers()
  const { data: clients } = useClients()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    control,
    watch,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  // Previa da reserva enquanto digita: taxa x km. Ver o total antes de salvar
  // e o que evita descobrir depois que digitou 8,00 no lugar de 0,80.
  const km = Number(watch('distanceKm')) || 0
  const reserveRate = watch('maintenanceReservePerKmCents') ?? 0
  const reserveTotal = km > 0 && reserveRate > 0 ? Math.round(km * reserveRate) : null

  useEffect(() => {
    if (!open) return
    setFormError(null)
    reset({
      name: trip?.name ?? '',
      startDateKey: trip?.startDateKey ?? toDateKey(new Date()),
      endDateKey: trip?.endDateKey ?? '',
      origin: trip?.origin ?? '',
      destination: trip?.destination ?? '',
      routeLabel: trip?.routeLabel ?? '',
      clientId: trip?.clientId ?? '',
      vehicleId: trip?.vehicleId ?? '',
      driverId: trip?.driverId ?? '',
      distanceKm: trip?.distanceKm ? String(trip.distanceKm) : '',
      workedHours: trip?.workedHours ? String(trip.workedHours) : '',
      weightTons: trip?.weightTons ? String(trip.weightTons) : '',
      maintenanceReservePerKmCents: trip?.maintenanceReservePerKmCents,
      status: trip?.status ?? 'in_progress',
      notes: trip?.notes ?? '',
    })
  }, [open, trip, reset])

  const onSubmit = handleSubmit(async (raw) => {
    const values = schema.parse(raw)
    setFormError(null)

    try {
      await save.mutateAsync({
        id: trip?.id,
        data: {
          code: trip?.code ?? nextTripCode(existingTrips),
          name: values.name,
          startDateKey: values.startDateKey,
          endDateKey: values.endDateKey,
          origin: values.origin,
          destination: values.destination,
          routeLabel: values.routeLabel,
          clientId: values.clientId || undefined,
          vehicleId: values.vehicleId || undefined,
          driverId: values.driverId || undefined,
          distanceKm: toNumber(values.distanceKm),
          workedHours: toNumber(values.workedHours),
          weightTons: toNumber(values.weightTons),
          maintenanceReservePerKmCents: values.maintenanceReservePerKmCents || undefined,
          status: values.status,
          notes: values.notes,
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
      title={trip ? `Editar viagem ${trip.code}` : 'Nova viagem'}
      description={
        trip ? undefined : 'Só a data de início é obrigatória — o resto pode ir sendo preenchido durante a viagem.'
      }
      size="lg"
      footer={<FormActions onCancel={onClose} submitting={isSubmitting} formId="trip-form" />}
    >
      <form id="trip-form" onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field
          label="Nome da viagem"
          error={errors.name?.message}
          hint="Opcional — em branco, a viagem é identificada pela rota."
        >
          <input {...register('name')} className={inputClass} placeholder="Frete Salvador — Cliente XYZ" />
        </Field>

        <FormGrid>
          <Field label="Início" required error={errors.startDateKey?.message}>
            <input {...register('startDateKey')} type="date" className={inputClass} />
          </Field>

          <Field label="Término" error={errors.endDateKey?.message}>
            <input {...register('endDateKey')} type="date" className={inputClass} />
          </Field>

          <Field label="Origem" error={errors.origin?.message}>
            <input {...register('origin')} className={inputClass} placeholder="Salvador, BA" />
          </Field>

          <Field label="Destino" error={errors.destination?.message}>
            <input
              {...register('destination')}
              className={inputClass}
              placeholder="Itaberaba, BA"
            />
          </Field>
        </FormGrid>

        {/*
          §7 do doc original: o "DESTINO" da planilha nem sempre era cidade —
          aparecia "RETORNO", "Baixo Volume". Por isso existe um campo de texto
          livre em vez de forçar tudo a virar lugar.
        */}
        <Field
          label="Rótulo da rota"
          error={errors.routeLabel?.message}
          hint="Texto livre para quando a viagem não é de cidade a cidade: retorno, coleta, baixo volume."
        >
          <input {...register('routeLabel')} className={inputClass} placeholder="Retorno vazio" />
        </Field>

        <FormGrid>
          <Field label="Veículo" error={errors.vehicleId?.message}>
            <select {...register('vehicleId')} className={inputClass}>
              <option value="">Nenhum</option>
              {(vehicles ?? [])
                .filter((vehicle) => vehicle.active || vehicle.id === trip?.vehicleId)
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
                .filter((driver) => driver.active || driver.id === trip?.driverId)
                .map((driver) => (
                  <option key={driver.id} value={driver.id}>
                    {driver.name}
                  </option>
                ))}
            </select>
          </Field>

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

          <Field
            label="Situação"
            required
            error={errors.status?.message}
            hint="Ao concluir, as receitas pendentes da viagem passam para recebidas."
          >
            <select {...register('status')} className={inputClass}>
              {(Object.keys(TRIP_STATUS) as TripStatus[]).map((value) => (
                <option key={value} value={value}>
                  {TRIP_STATUS[value].label}
                </option>
              ))}
            </select>
          </Field>

          <Field
            label="Quilômetros"
            error={errors.distanceKm?.message}
            hint="Sem km não há lucro por km."
          >
            <input
              {...register('distanceKm')}
              type="number"
              inputMode="numeric"
              className={inputClass}
              placeholder="520"
            />
          </Field>

          <Field label="Horas trabalhadas" error={errors.workedHours?.message}>
            <input
              {...register('workedHours')}
              type="number"
              inputMode="numeric"
              className={inputClass}
              placeholder="9"
            />
          </Field>

          <Field label="Toneladas" error={errors.weightTons?.message}>
            <input
              {...register('weightTons')}
              type="number"
              step="any"
              inputMode="decimal"
              className={inputClass}
              placeholder="32,5"
            />
          </Field>

          <Field
            label="Reserva de m. (por km)"
            error={errors.maintenanceReservePerKmCents?.message}
            hint={
              reserveTotal !== null
                ? `${formatKm(km)} × ${formatCurrency(reserveRate)} = ${formatCurrency(reserveTotal)} reservados`
                : 'Quanto separar por km rodado para manutenção futura.'
            }
          >
            <Controller
              name="maintenanceReservePerKmCents"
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
        </FormGrid>

        {reserveTotal !== null && (
          <p className="rounded-lg bg-background px-3 py-2 text-xs text-muted">
            A reserva é demonstrativa: mostra quanto sobra depois de guardar, mas não
            entra nos gastos do período. A manutenção real continua sendo a que você
            lança quando o caminhão vai à oficina.
          </p>
        )}

        <Field label="Observações" error={errors.notes?.message}>
          <textarea {...register('notes')} rows={2} className={inputClass} />
        </Field>

        <FormError message={formError} />
      </form>
    </Modal>
  )
}
