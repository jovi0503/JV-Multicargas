import { useEffect, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Field, FormActions, FormError, FormGrid, inputClass } from '@/components/ui/form'
import { MoneyInput } from '@/components/ui/MoneyInput'
import { firestoreErrorMessage } from '@/firebase/errors'
import { formatDateKey } from '@/lib/format'
import { requiredDateKey, requiredMoneyCents } from '@/lib/validation'
import { MONTH_NAMES } from '@/lib/date'
import { usePayRecurring } from './useRecurring'
import type { Occurrence } from './recurringOccurrences'

const schema = z.object({
  dateKey: requiredDateKey('Informe a data do pagamento.'),
  amountCents: requiredMoneyCents(),
})

type FormValues = z.input<typeof schema>

const monthLabel = (monthKey: string) => {
  const [year, month] = monthKey.split('-').map(Number)
  return `${MONTH_NAMES[month - 1]} de ${year}`
}

export function PayRecurringModal({
  occurrence,
  monthKey,
  onClose,
}: {
  /** null = fechado */
  occurrence: Occurrence | null
  monthKey: string
  onClose: () => void
}) {
  const pay = usePayRecurring()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  useEffect(() => {
    if (!occurrence) return
    setFormError(null)
    reset({
      // Data do vencimento como padrao: o caso comum e pagar em dia.
      dateKey: occurrence.dueDateKey,
      amountCents: occurrence.recurring.amountCents,
    })
  }, [occurrence, reset])

  const onSubmit = handleSubmit(async (raw) => {
    if (!occurrence) return
    const values = schema.parse(raw)
    setFormError(null)

    try {
      await pay.mutateAsync({
        recurring: occurrence.recurring,
        monthKey,
        dateKey: values.dateKey,
        amountCents: values.amountCents,
      })
      onClose()
    } catch (error) {
      setFormError(firestoreErrorMessage(error))
    }
  })

  return (
    <Modal
      open={occurrence !== null}
      onClose={onClose}
      title={`Pagar ${occurrence?.recurring.name ?? ''}`}
      description={`Competência de ${monthLabel(monthKey)} · vence ${formatDateKey(occurrence?.dueDateKey)}`}
      size="sm"
      footer={
        <FormActions
          onCancel={onClose}
          submitting={isSubmitting}
          submitLabel="Confirmar pagamento"
          formId="pay-recurring-form"
        />
      }
    >
      <form id="pay-recurring-form" onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormGrid>
          <Field
            label="Data do pagamento"
            required
            error={errors.dateKey?.message}
            hint="Pagou atrasado? A despesa entra nesta data, mas continua contando para o mês de competência."
          >
            <input {...register('dateKey')} type="date" className={inputClass} />
          </Field>

          <Field
            label="Valor pago"
            required
            error={errors.amountCents?.message}
            hint="Veio diferente do previsto? Corrija aqui."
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
                  autoFocus
                />
              )}
            />
          </Field>
        </FormGrid>

        <p className="rounded-lg bg-background px-3 py-2 text-xs text-muted">
          Confirmar lança a despesa no financeiro. Ela passa a aparecer no Extrato e nos
          gastos do período.
        </p>

        <FormError message={formError} />
      </form>
    </Modal>
  )
}
