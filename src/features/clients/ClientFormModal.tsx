import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Field, FormActions, FormError, FormGrid, inputClass } from '@/components/ui/form'
import { firestoreErrorMessage } from '@/firebase/errors'
import { documentField, optionalText, requiredText, UF } from '@/lib/validation'
import { useSaveClient } from './useClients'
import type { Client } from '@/types'

const schema = z.object({
  name: requiredText('Informe o nome do cliente.'),
  document: documentField,
  phone: optionalText,
  // z.email() rejeita "", entao o campo vazio precisa passar antes da validacao.
  email: z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || z.email().safeParse(value).success, 'E-mail inválido.')
    .transform((value) => value || undefined),
  city: optionalText,
  state: z.string().optional(),
  notes: optionalText,
})

type FormValues = z.input<typeof schema>

export function ClientFormModal({
  open,
  client,
  onClose,
}: {
  open: boolean
  client?: Client
  onClose: () => void
}) {
  const save = useSaveClient()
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
      name: client?.name ?? '',
      document: client?.document ?? '',
      phone: client?.phone ?? '',
      email: client?.email ?? '',
      city: client?.city ?? '',
      state: client?.state ?? '',
      notes: client?.notes ?? '',
    })
  }, [open, client, reset])

  const onSubmit = handleSubmit(async (raw) => {
    const values = schema.parse(raw)
    setFormError(null)

    try {
      await save.mutateAsync({
        id: client?.id,
        data: {
          name: values.name,
          document: values.document,
          phone: values.phone,
          email: values.email,
          city: values.city,
          state: values.state || undefined,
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
      title={client ? 'Editar cliente' : 'Novo cliente'}
      description={client ? undefined : 'Só o nome é obrigatório.'}
      size="lg"
      footer={
        <FormActions onCancel={onClose} submitting={isSubmitting} formId="client-form" />
      }
    >
      <form id="client-form" onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormGrid>
          <Field label="Nome" required error={errors.name?.message}>
            <input
              {...register('name')}
              className={inputClass}
              placeholder="Distribuidora Vale Verde"
              autoFocus
            />
          </Field>

          <Field label="CPF ou CNPJ" error={errors.document?.message}>
            <input
              {...register('document')}
              inputMode="numeric"
              className={inputClass}
              placeholder="00.000.000/0001-00"
            />
          </Field>

          <Field label="Telefone" error={errors.phone?.message}>
            <input
              {...register('phone')}
              type="tel"
              className={inputClass}
              placeholder="(71) 3000-0000"
            />
          </Field>

          <Field label="E-mail" error={errors.email?.message}>
            <input
              {...register('email')}
              type="email"
              className={inputClass}
              placeholder="financeiro@empresa.com.br"
            />
          </Field>

          <Field label="Cidade" error={errors.city?.message}>
            <input
              {...register('city')}
              className={inputClass}
              placeholder="Feira de Santana"
            />
          </Field>

          <Field label="Estado" error={errors.state?.message}>
            <select {...register('state')} className={inputClass}>
              <option value="">Não informado</option>
              {UF.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </select>
          </Field>
        </FormGrid>

        <Field label="Observações" error={errors.notes?.message}>
          <textarea {...register('notes')} rows={3} className={inputClass} />
        </Field>

        <FormError message={formError} />
      </form>
    </Modal>
  )
}
