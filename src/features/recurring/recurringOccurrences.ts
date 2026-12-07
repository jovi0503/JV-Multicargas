/**
 * Ocorrencias de despesa fixa em um mes.
 *
 * Nada aqui e gravado: dado um molde e as despesas ja lancadas, a ocorrencia
 * do mes e calculada. Gravar doze ocorrencias por ano por molde criaria a
 * segunda fonte de verdade que o sistema evita — e exigiria um job para gerar as
 * do ano que vem.
 */
import type { Expense, RecurringExpense } from '@/types'

export type OccurrenceStatus = 'paid' | 'overdue' | 'dueSoon' | 'upcoming'

export type Occurrence = {
  recurring: RecurringExpense
  /** Data de vencimento no mes consultado. */
  dueDateKey: string
  status: OccurrenceStatus
  /** Negativo quando ja venceu. */
  daysUntilDue: number
  /** A despesa que quitou o mes, quando existe. */
  expense?: Expense
}

/** Quantos dias antes do vencimento a ocorrencia ja pede atencao. */
export const DUE_SOON_DAYS = 7

const pad = (n: number) => String(n).padStart(2, '0')

/** "2026-09-15" -> "2026-09" */
export const monthKeyOf = (dateKey: string): string => dateKey.slice(0, 7)

export function daysInMonth(monthKey: string): number {
  const [year, month] = monthKey.split('-').map(Number)
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/**
 * Data de vencimento no mes.
 *
 * Dia 31 em fevereiro nao existe: cai no ultimo dia do mes. Sem isto o
 * Date do JS viraria 3 de marco e o vencimento pularia de mes.
 */
export function occurrenceDueDateKey(monthKey: string, dueDay: number): string {
  const day = Math.min(Math.max(dueDay, 1), daysInMonth(monthKey))
  return `${monthKey}-${pad(day)}`
}

function diffDays(fromKey: string, toKey: string): number {
  const utc = (key: string) => {
    const [y, m, d] = key.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((utc(toKey) - utc(fromKey)) / 86_400_000)
}

/**
 * O molde vale para o mes?
 *
 * Inativo continua aparecendo nos meses que ja foram pagos: desativar o
 * rastreador em outubro nao pode apagar de setembro o registro de que ele foi
 * pago. O que a desativacao faz e parar de cobrar dali para frente.
 */
function appliesTo(recurring: RecurringExpense, monthKey: string, paid: boolean): boolean {
  if (monthKey < recurring.startMonthKey) return false
  return recurring.active || paid
}

export function buildOccurrences({
  recurring,
  expenses,
  monthKey,
  todayKey,
}: {
  recurring: RecurringExpense[]
  /** Despesas com `sourceMonthKey` deste mes — as que ja quitaram ocorrencias. */
  expenses: Expense[]
  monthKey: string
  todayKey: string
}): Occurrence[] {
  const paidBySource = new Map(
    expenses
      .filter((e) => e.sourceCollection === 'recurringExpenses' && e.sourceId)
      .map((e) => [e.sourceId as string, e])
  )

  return recurring
    .map((item): Occurrence | null => {
      const expense = paidBySource.get(item.id)
      if (!appliesTo(item, monthKey, Boolean(expense))) return null

      const dueDateKey = occurrenceDueDateKey(monthKey, item.dueDay)
      const daysUntilDue = diffDays(todayKey, dueDateKey)

      const status: OccurrenceStatus = expense
        ? 'paid'
        : daysUntilDue < 0
          ? 'overdue'
          : daysUntilDue <= DUE_SOON_DAYS
            ? 'dueSoon'
            : 'upcoming'

      return { recurring: item, dueDateKey, status, daysUntilDue, expense }
    })
    .filter((o): o is Occurrence => o !== null)
    .sort((a, b) => a.dueDateKey.localeCompare(b.dueDateKey))
}

/** O que o painel precisa destacar: vencido ou vencendo nos proximos dias. */
export function needsAttention(occurrences: Occurrence[]): Occurrence[] {
  return occurrences.filter((o) => o.status === 'overdue' || o.status === 'dueSoon')
}

export function totalCents(occurrences: Occurrence[]): number {
  return occurrences.reduce(
    (sum, o) => sum + (o.expense?.amountCents ?? o.recurring.amountCents),
    0
  )
}
