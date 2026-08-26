import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export const inputClass =
  'w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none placeholder:text-muted focus:border-blue disabled:bg-background disabled:text-muted'

export function Field({
  label,
  error,
  hint,
  required,
  className,
  children,
}: {
  label: string
  error?: string
  hint?: string
  required?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 block text-sm font-medium text-ink">
        {label}
        {required && <span className="ml-0.5 text-danger">*</span>}
      </span>
      {children}
      {error ? (
        <span className="mt-1 block text-xs text-danger">{error}</span>
      ) : (
        hint && <span className="mt-1 block text-xs text-muted">{hint}</span>
      )}
    </label>
  )
}

/** Grade de formulario: uma coluna no mobile, duas a partir de sm. */
export function FormGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
}

export function FormActions({
  onCancel,
  submitting,
  submitLabel = 'Salvar',
  formId,
}: {
  onCancel: () => void
  submitting: boolean
  submitLabel?: string
  /**
   * O rodape do modal fica fora do <form>. O atributo `form` do HTML liga o
   * botao ao formulario por id — sem ele, o submit simplesmente nao dispara.
   */
  formId: string
}) {
  return (
    <>
      <button
        type="button"
        onClick={onCancel}
        disabled={submitting}
        className="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-background disabled:opacity-60"
      >
        Cancelar
      </button>
      <button
        type="submit"
        form={formId}
        disabled={submitting}
        className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
      >
        {/* §44 — desabilitado durante o envio previne duplo submit */}
        {submitting ? 'Salvando...' : submitLabel}
      </button>
    </>
  )
}

/** §71 — erro de escrita aparece no formulario, em portugues. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{message}</p>
  )
}
