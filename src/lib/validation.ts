/**
 * Peças de validacao compartilhadas pelos formularios (§81.6).
 *
 * Os formularios trabalham com string em todo campo, porque e isso que um
 * <input> entrega. A conversao para numero acontece no mapeamento para o
 * dominio, nao no meio do zod — assim "" continua sendo "vazio" e nao vira 0.
 */
import { z } from 'zod'

/** Texto opcional: "" e espaco em branco viram undefined, nao string vazia. */
export const optionalText = z
  .string()
  .trim()
  .max(300, 'Máximo de 300 caracteres.')
  .optional()
  .transform((value) => value || undefined)

export const requiredText = (message: string, max = 120) =>
  z.string().trim().min(1, message).max(max, `Máximo de ${max} caracteres.`)

/** Campo numerico opcional que chega como string do <input type="number">. */
export const optionalNumberText = (
  message: string,
  { min = 0, max = Number.MAX_SAFE_INTEGER }: { min?: number; max?: number } = {}
) =>
  z
    .string()
    .trim()
    .optional()
    .refine((value) => {
      if (!value) return true
      const parsed = Number(value)
      return Number.isFinite(parsed) && parsed >= min && parsed <= max
    }, message)

export function toNumber(value?: string): number | undefined {
  if (!value?.trim()) return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

/**
 * Valor monetario obrigatorio, em centavos inteiros (§46).
 *
 * `z.custom` em vez de `z.number().positive()` porque o campo vazio chega como
 * `undefined` e a cadeia normal dispara a mensagem generica de tipo
 * ("expected number") antes de chegar no positive. Aqui vazio, zero e negativo
 * dao a mesma frase util — e a saida tipa como `number`, sem `!` no submit.
 */
export const requiredMoneyCents = (message = 'Informe um valor maior que zero.') =>
  z.custom<number>(
    (value) => typeof value === 'number' && Number.isInteger(value) && value > 0,
    { message }
  )

/** Data de negocio. <input type="date"> ja devolve exatamente "YYYY-MM-DD". */
export const requiredDateKey = (message = 'Informe a data.') =>
  z
    .string()
    .trim()
    .refine((value) => /^\d{4}-\d{2}-\d{2}$/.test(value), message)

export const optionalDateKey = z
  .string()
  .trim()
  .optional()
  .refine((value) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value), 'Data inválida.')
  .transform((value) => value || undefined)

// —— Placa brasileira ————————————————————————————————————

const PLATE_OLD = /^[A-Z]{3}\d{4}$/ // ABC1234
const PLATE_MERCOSUL = /^[A-Z]{3}\d[A-Z]\d{2}$/ // ABC1D23

/** Tira hifen, espaco e caixa: "jqp-2e47" e "JQP2E47" viram o mesmo dado. */
export function normalizePlate(value: string): string {
  return value.replace(/[\s-]/g, '').toUpperCase()
}

export const plateField = z
  .string()
  .trim()
  .min(1, 'Informe a placa.')
  .transform(normalizePlate)
  .refine(
    (value) => PLATE_OLD.test(value) || PLATE_MERCOSUL.test(value),
    'Placa inválida. Use ABC1234 ou ABC1D23.'
  )

/** Formata para exibicao: ABC-1234 no padrao antigo, ABC1D23 no Mercosul. */
export function formatPlate(value: string): string {
  const plate = normalizePlate(value)
  return PLATE_OLD.test(plate) ? `${plate.slice(0, 3)}-${plate.slice(3)}` : plate
}

// —— Documentos ——————————————————————————————————————————

export const onlyDigits = (value: string) => value.replace(/\D/g, '')

/**
 * Valida so o tamanho, nao os digitos verificadores.
 * Digito verificador entra quando houver emissao fiscal — hoje o campo e
 * cadastral e um CPF errado nao quebra nada no sistema.
 * ponytail: sem check digit; adicionar junto com o modulo fiscal.
 */
export const cpfField = z
  .string()
  .trim()
  .optional()
  .refine((value) => !value || onlyDigits(value).length === 11, 'CPF deve ter 11 dígitos.')
  .transform((value) => (value ? onlyDigits(value) : undefined))

export const documentField = z
  .string()
  .trim()
  .optional()
  .refine((value) => {
    if (!value) return true
    const digits = onlyDigits(value).length
    return digits === 11 || digits === 14
  }, 'Informe um CPF (11 dígitos) ou CNPJ (14 dígitos).')
  .transform((value) => (value ? onlyDigits(value) : undefined))

export function formatDocument(value?: string): string {
  if (!value) return '—'
  const digits = onlyDigits(value)
  if (digits.length === 11) {
    return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
  }
  if (digits.length === 14) {
    return digits.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')
  }
  return value
}

export const UF = [
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT',
  'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO',
] as const
