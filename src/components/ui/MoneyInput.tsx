import { cn } from '@/lib/cn'
import { formatCurrency } from '@/lib/format'

/**
 * Campo de dinheiro — §54.
 *
 * O valor trafega em CENTAVOS INTEIROS, nunca em reais fracionados (§46).
 * Nao existe parse de "1.234,56" em lugar nenhum: os digitos entram pela
 * direita, como em maquininha de cartao — 1 vira R$ 0,01, 1234 vira R$ 12,34.
 * Isso elimina de uma vez ponto vs virgula, separador de milhar e colagem de
 * texto com formato estranho.
 */
export function MoneyInput({
  value,
  onChange,
  onBlur,
  name,
  placeholder = 'R$ 0,00',
  disabled,
  autoFocus,
  className,
}: {
  /** centavos */
  value: number | undefined
  onChange: (cents: number | undefined) => void
  onBlur?: () => void
  name?: string
  placeholder?: string
  disabled?: boolean
  autoFocus?: boolean
  className?: string
}) {
  const display = value === undefined || value === null ? '' : formatCurrency(value)

  return (
    <input
      name={name}
      value={display}
      onBlur={onBlur}
      disabled={disabled}
      autoFocus={autoFocus}
      // inputMode numeric abre o teclado numerico no celular; type continua
      // text porque type=number recusa a mascara.
      inputMode="numeric"
      placeholder={placeholder}
      className={cn('tabular text-right', className)}
      onChange={(event) => {
        const digits = event.target.value.replace(/\D/g, '')
        if (!digits) return onChange(undefined)
        // Trunca em 15 digitos: acima disso Number perde precisao inteira.
        onChange(Number(digits.slice(0, 15)))
      }}
    />
  )
}
