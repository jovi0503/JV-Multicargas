import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Field, FormActions, FormError, FormGrid, inputClass } from '@/components/ui/form'
import { firestoreErrorMessage } from '@/firebase/errors'
import { cpfField, optionalText, requiredText } from '@/lib/validation'
import { useSaveDriver } from './useDrivers'
import type { Driver } from '@/types'

/** §21 — categorias da CNH; caminhão exige C, D ou E. */
const CNH_CATEGORIES = ['C', 'D', 'E', 'AC', 'AD', 'AE', 'B', 'AB'] as const

const schema = z.object({
  name: requiredText('Informe o nome do motorista.'),
  phone: optionalText,
  cpf: cpfField,
  cnhNumber: optionalText,
  cnhCategory: z.string().optional(),
  active: z.boolean(),
  notes: optionalText,
})

type FormValues = z.input<typeof schema>

export function DriverFormModal({
  open,
  driver,
  onClose,
}: {
  open: boolean
  driver?: Driver
  onClose: () => void
}) {
  const save = useSaveDriver()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  useEffect(() => {
    if (!open) return
    setFormError(null)
    reset({
      name: driver?.name ?? '',
      phone: driver?.phone ?? '',
      cpf: driver?.cpf ?? '',
      cnhNumber: driver?.cnhNumber ?? '',
      cnhCategory: driver?.cnhCategory ?? '',
      active: driver?.active ?? true,
      notes: driver?.notes ?? '',
    })
  }, [open, driver, reset])

  const onSubmit = handleSubmit(async (raw) => {
    const values = schema.parse(raw)
    setFormError(null)

    try {
      await save.mutateAsync({
        id: driver?.id,
        data: {
          name: values.name,
          phone: values.phone,
          cpf: values.cpf,
          cnhNumber: values.cnhNumber,
          cnhCategory: values.cnhCategory || undefined,
          active: values.active,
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
      title={driver ? 'Editar motorista' : 'Novo motorista'}
      description={driver ? undefined : 'Só o nome é obrigatório.'}
      size="lg"
      footer={
        <FormActions onCancel={onClose} submitting={isSubmitting} formId="driver-form" />
      }
    >
      <form id="driver-form" onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormGrid>
          <Field label="Nome" required error={errors.name?.message}>
            <input
              {...register('name')}
              className={inputClass}
              placeholder="João Batista"
              autoFocus
            />
          </Field>

          <Field label="Telefone" error={errors.phone?.message}>
            <input
              {...register('phone')}
              type="tel"
              className={inputClass}
              placeholder="(71) 99812-4455"
            />
          </Field>

          <Field label="CPF" error={errors.cpf?.message}>
            <input
              {...register('cpf')}
              inputMode="numeric"
              className={inputClass}
              placeholder="000.000.000-00"
            />
          </Field>

          <Field label="Número da CNH" error={errors.cnhNumber?.message}>
            <input {...register('cnhNumber')} inputMode="numeric" className={inputClass} />
          </Field>

          <Field
            label="Categoria da CNH"
            error={errors.cnhCategory?.message}
            hint="Caminhão exige C, D ou E."
          >
            <select {...register('cnhCategory')} className={inputClass}>
              <option value="">Não informada</option>
              {CNH_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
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
            Motorista ativo
            <span className="ml-1.5 text-muted">— inativos somem dos seletores</span>
          </span>
        </label>

        <FormError message={formError} />
      </form>
    </Modal>
  )
}
