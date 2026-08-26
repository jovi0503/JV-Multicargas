import { describe, expect, it } from 'vitest'
import {
  buildOccurrences,
  daysInMonth,
  needsAttention,
  occurrenceDueDateKey,
  totalCents,
} from './recurringOccurrences'
import type { Expense, RecurringExpense } from '@/types'

const audit = { createdAt: new Date(), updatedAt: new Date() }

const molde = (over: Partial<RecurringExpense> = {}): RecurringExpense => ({
  id: 'financiamento',
  name: 'Financiamento',
  categoryId: 'financiamento',
  amountCents: 320_000,
  dueDay: 10,
  active: true,
  startMonthKey: '2026-01',
  ...audit,
  ...over,
})

const pagamento = (over: Partial<Expense> = {}): Expense => ({
  id: 'e1',
  dateKey: '2026-09-10',
  amountCents: 320_000,
  categoryId: 'financiamento',
  sourceCollection: 'recurringExpenses',
  sourceId: 'financiamento',
  sourceMonthKey: '2026-09',
  ...audit,
  ...over,
})

describe('occurrenceDueDateKey — dia que nao existe no mes', () => {
  it('dia normal fica como esta', () => {
    expect(occurrenceDueDateKey('2026-09', 10)).toBe('2026-09-10')
  })

  it('dia 31 em fevereiro cai no ultimo dia', () => {
    // Sem o corte, o Date do JS viraria 3 de marco e o vencimento mudaria de mes.
    expect(occurrenceDueDateKey('2026-02', 31)).toBe('2026-02-28')
  })

  it('ano bissexto ganha o dia 29', () => {
    expect(occurrenceDueDateKey('2028-02', 31)).toBe('2028-02-29')
    expect(daysInMonth('2028-02')).toBe(29)
  })

  it('dia 31 em mes de 30 dias', () => {
    expect(occurrenceDueDateKey('2026-04', 31)).toBe('2026-04-30')
  })
})

describe('buildOccurrences — situacao do mes', () => {
  const base = { recurring: [molde()], expenses: [], monthKey: '2026-09' }

  it('sem pagamento e com vencimento no futuro distante fica em aberto', () => {
    const [o] = buildOccurrences({ ...base, todayKey: '2026-09-01' })
    expect(o.status).toBe('upcoming')
    expect(o.dueDateKey).toBe('2026-09-10')
    expect(o.daysUntilDue).toBe(9)
  })

  it('a menos de 7 dias do vencimento pede atencao', () => {
    const [o] = buildOccurrences({ ...base, todayKey: '2026-09-05' })
    expect(o.status).toBe('dueSoon')
    expect(o.daysUntilDue).toBe(5)
  })

  it('passou da data e nao foi paga: vencida', () => {
    const [o] = buildOccurrences({ ...base, todayKey: '2026-09-15' })
    expect(o.status).toBe('overdue')
    expect(o.daysUntilDue).toBe(-5)
  })

  it('no proprio dia ainda nao esta vencida', () => {
    const [o] = buildOccurrences({ ...base, todayKey: '2026-09-10' })
    expect(o.status).toBe('dueSoon')
    expect(o.daysUntilDue).toBe(0)
  })

  it('com despesa lancada fica paga, mesmo depois do vencimento', () => {
    const [o] = buildOccurrences({
      ...base,
      expenses: [pagamento()],
      todayKey: '2026-09-30',
    })
    expect(o.status).toBe('paid')
    expect(o.expense?.amountCents).toBe(320_000)
  })
})

describe('buildOccurrences — pagamento em atraso', () => {
  it('setembro pago em outubro conta para setembro, nao para outubro', () => {
    // O caso que o `sourceMonthKey` existe para resolver: a data do dinheiro
    // e outubro, a competencia e setembro.
    const atrasado = pagamento({ dateKey: '2026-10-02', sourceMonthKey: '2026-09' })

    const [setembro] = buildOccurrences({
      recurring: [molde()],
      expenses: [atrasado],
      monthKey: '2026-09',
      todayKey: '2026-10-05',
    })
    expect(setembro.status).toBe('paid')

    // Outubro nao herda o pagamento de setembro: segue em aberto.
    const [outubro] = buildOccurrences({
      recurring: [molde()],
      expenses: [],
      monthKey: '2026-10',
      todayKey: '2026-10-05',
    })
    expect(outubro.status).not.toBe('paid')
    expect(outubro.expense).toBeUndefined()
  })
})

describe('buildOccurrences — vigencia do molde', () => {
  it('nao cobra mes anterior ao inicio', () => {
    const occ = buildOccurrences({
      recurring: [molde({ startMonthKey: '2026-06' })],
      expenses: [],
      monthKey: '2026-05',
      todayKey: '2026-09-01',
    })
    expect(occ).toHaveLength(0)
  })

  it('cobra o proprio mes de inicio', () => {
    const occ = buildOccurrences({
      recurring: [molde({ startMonthKey: '2026-09' })],
      expenses: [],
      monthKey: '2026-09',
      todayKey: '2026-09-01',
    })
    expect(occ).toHaveLength(1)
  })

  it('molde desativado some dos meses em aberto', () => {
    const occ = buildOccurrences({
      recurring: [molde({ active: false })],
      expenses: [],
      monthKey: '2026-09',
      todayKey: '2026-09-01',
    })
    expect(occ).toHaveLength(0)
  })

  it('mas o mes que ja foi pago continua no historico', () => {
    // Desativar o rastreador em outubro nao pode apagar de setembro o
    // registro de que ele foi pago.
    const occ = buildOccurrences({
      recurring: [molde({ active: false })],
      expenses: [pagamento()],
      monthKey: '2026-09',
      todayKey: '2026-10-01',
    })
    expect(occ).toHaveLength(1)
    expect(occ[0].status).toBe('paid')
  })
})

describe('buildOccurrences — varios moldes', () => {
  const varios = [
    molde({ id: 'seguro', name: 'Seguro do baú', dueDay: 20, amountCents: 165_000 }),
    molde({ id: 'financiamento', name: 'Financiamento', dueDay: 10 }),
    molde({ id: 'rastreador', name: 'Rastreador', dueDay: 5, amountCents: 12_000 }),
  ]

  it('ordena por data de vencimento', () => {
    const occ = buildOccurrences({
      recurring: varios,
      expenses: [],
      monthKey: '2026-09',
      todayKey: '2026-09-01',
    })
    expect(occ.map((o) => o.recurring.name)).toEqual([
      'Rastreador',
      'Financiamento',
      'Seguro do baú',
    ])
  })

  it('so o que pede atencao entra no alerta', () => {
    const occ = buildOccurrences({
      recurring: varios,
      expenses: [],
      monthKey: '2026-09',
      todayKey: '2026-09-08',
    })
    // Rastreador venceu dia 5, financiamento vence dia 10; seguro so dia 20.
    expect(needsAttention(occ).map((o) => o.recurring.name)).toEqual([
      'Rastreador',
      'Financiamento',
    ])
  })

  it('total usa o valor realizado quando pago, o do molde quando nao', () => {
    const occ = buildOccurrences({
      recurring: varios,
      // Seguro subiu: pagou 180 em vez dos 165 do molde.
      expenses: [pagamento({ sourceId: 'seguro', amountCents: 180_000 })],
      monthKey: '2026-09',
      todayKey: '2026-09-08',
    })
    expect(totalCents(occ)).toBe(12_000 + 320_000 + 180_000)
  })
})
