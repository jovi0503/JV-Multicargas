import { describe, expect, it } from 'vitest'
import {
  calculateCostDistribution,
  calculateFinancialSummary,
  percentChange,
  safeDivide,
  type FinancialInput,
} from './financialCalculations'
import { calculateTripProfitability, calculateTripsProfitability } from './tripCalculations'
import { formatCurrency, formatPercent } from '@/lib/format'
import type { Expense, ExpenseCategory, Revenue, Trip } from '@/types'

/**
 * Intl pt-BR separa "R$" do numero com espaco nao-quebravel. Normaliza para
 * o teste poder comparar com o texto do especificacao.
 */
const money = (cents: number | null) =>
  formatCurrency(cents).replace(/\s/g, ' ')

const audit = { createdAt: new Date(), updatedAt: new Date() }

const JULHO = { startDateKey: '2026-07-01', endDateKey: '2026-07-31' }

let seq = 0
const nextId = () => `id-${++seq}`

function revenue(partial: Partial<Revenue> = {}): Revenue {
  return {
    id: nextId(),
    dateKey: '2026-07-10',
    amountCents: 0,
    status: 'received',
    ...audit,
    ...partial,
  }
}

function expense(partial: Partial<Expense> = {}): Expense {
  return {
    id: nextId(),
    dateKey: '2026-07-10',
    amountCents: 0,
    categoryId: 'cat-diesel',
    ...audit,
    ...partial,
  }
}

function trip(partial: Partial<Trip> = {}): Trip {
  return {
    id: nextId(),
    code: 'V-001',
    startDateKey: '2026-07-10',
    status: 'completed',
    ...audit,
    ...partial,
  }
}

function category(
  id: string,
  kind: ExpenseCategory['kind'],
  name = id
): ExpenseCategory {
  return {
    id,
    name,
    slug: id,
    kind,
    active: true,
    isSystem: true,
    ...audit,
  }
}

const CATEGORIES = [
  category('cat-diesel', 'operational', 'Diesel'),
  category('cat-pedagio', 'operational', 'Pedágio'),
  category('cat-seguro', 'fixed', 'Seguro'),
  category('cat-multa', 'extra', 'Multas'),
]

const empty: FinancialInput = {
  period: JULHO,
  revenues: [],
  expenses: [],
  categories: CATEGORIES,
  trips: [],
}

// ————————————————————————————————————————————————————————————
// §31 — teste de regressao com os numeros reais da planilha.
// Se um destes quebrar, a formula mudou. Nao "conserte" o esperado.
// ————————————————————————————————————————————————————————————

describe('§31 — validacao com os dados da planilha', () => {
  const summary = calculateFinancialSummary({
    ...empty,
    revenues: [revenue({ amountCents: 5_245_000 })],
    expenses: [
      expense({ categoryId: 'cat-diesel', amountCents: 3_668_000 }),
      expense({ categoryId: 'cat-multa', amountCents: 79_000 }),
    ],
    trips: [trip({ distanceKm: 8760, workedHours: 268 })],
  })

  it('reproduz os totais do mes', () => {
    expect(money(summary.revenueCents)).toBe('R$ 52.450,00')
    expect(money(summary.operationalCostsCents)).toBe('R$ 36.680,00')
    expect(money(summary.extraExpensesCents)).toBe('R$ 790,00')
    expect(money(summary.totalExpensesCents)).toBe('R$ 37.470,00')
    expect(money(summary.profitCents)).toBe('R$ 14.980,00')
  })

  it('reproduz km, horas e dias corridos', () => {
    expect(summary.totalKm).toBe(8760)
    expect(summary.workedHours).toBe(268)
    expect(summary.calendarDays).toBe(31)
  })

  it('reproduz as metricas por km', () => {
    expect(money(summary.revenuePerKmCents)).toBe('R$ 5,99')
    expect(money(summary.expensePerKmCents)).toBe('R$ 4,28')
    expect(money(summary.profitPerKmCents)).toBe('R$ 1,71')
  })

  it('reproduz as metricas por hora', () => {
    expect(money(summary.revenuePerHourCents)).toBe('R$ 195,71')
    expect(money(summary.expensePerHourCents)).toBe('R$ 139,81')
    expect(money(summary.profitPerHourCents)).toBe('R$ 55,90')
  })

  it('reproduz as metricas por dia corrido', () => {
    expect(money(summary.revenuePerCalendarDayCents)).toBe('R$ 1.691,94')
    expect(money(summary.expensePerCalendarDayCents)).toBe('R$ 1.208,71')
    expect(money(summary.profitPerCalendarDayCents)).toBe('R$ 483,23')
  })

  it('calcula a margem', () => {
    expect(formatPercent(summary.profitMarginPct)).toBe('28,6%')
  })
})

// ————————————————————————————————————————————————————————————

describe('safeDivide (§27)', () => {
  it('divide normalmente', () => {
    expect(safeDivide(10, 2)).toBe(5)
  })

  it('devolve null em vez de Infinity quando o divisor e zero', () => {
    expect(safeDivide(10, 0)).toBeNull()
  })

  it('devolve null em vez de NaN quando ambos sao zero', () => {
    expect(safeDivide(0, 0)).toBeNull()
  })

  it('devolve null para divisor negativo', () => {
    expect(safeDivide(10, -5)).toBeNull()
  })

  it('aceita numerador negativo (prejuizo)', () => {
    expect(safeDivide(-10, 2)).toBe(-5)
  })
})

describe('classificacao por tipo de categoria (§26)', () => {
  const summary = calculateFinancialSummary({
    ...empty,
    expenses: [
      expense({ categoryId: 'cat-diesel', amountCents: 100_000 }),
      expense({ categoryId: 'cat-pedagio', amountCents: 30_000 }),
      expense({ categoryId: 'cat-seguro', amountCents: 50_000 }),
      expense({ categoryId: 'cat-multa', amountCents: 20_000 }),
    ],
  })

  it('separa operacional, fixo e extra', () => {
    expect(summary.operationalCostsCents).toBe(130_000)
    expect(summary.fixedCostsCents).toBe(50_000)
    expect(summary.extraExpensesCents).toBe(20_000)
  })

  it('soma os tres em gastos totais', () => {
    expect(summary.totalExpensesCents).toBe(200_000)
  })

  it('nao perde despesa de categoria desconhecida', () => {
    const orphan = calculateFinancialSummary({
      ...empty,
      expenses: [expense({ categoryId: 'nao-existe', amountCents: 12_345 })],
    })
    expect(orphan.totalExpensesCents).toBe(12_345)
    expect(orphan.extraExpensesCents).toBe(12_345)
  })
})

describe('filtros do periodo', () => {
  it('ignora lancamentos fora do periodo', () => {
    const summary = calculateFinancialSummary({
      ...empty,
      revenues: [
        revenue({ dateKey: '2026-06-30', amountCents: 999_999 }),
        revenue({ dateKey: '2026-07-01', amountCents: 100_000 }),
        revenue({ dateKey: '2026-07-31', amountCents: 100_000 }),
        revenue({ dateKey: '2026-08-01', amountCents: 999_999 }),
      ],
    })
    expect(summary.revenueCents).toBe(200_000)
  })

  it('exclui receita cancelada (§26)', () => {
    const summary = calculateFinancialSummary({
      ...empty,
      revenues: [
        revenue({ amountCents: 100_000, status: 'received' }),
        revenue({ amountCents: 100_000, status: 'pending' }),
        revenue({ amountCents: 500_000, status: 'canceled' }),
      ],
    })
    expect(summary.revenueCents).toBe(200_000)
  })

  it('exclui viagem cancelada dos km', () => {
    const summary = calculateFinancialSummary({
      ...empty,
      trips: [
        trip({ distanceKm: 500 }),
        trip({ distanceKm: 900, status: 'canceled' }),
      ],
    })
    expect(summary.totalKm).toBe(500)
  })

  it('folga nao conta como viagem nem como dia trabalhado, mas o gasto dela fica', () => {
    const summary = calculateFinancialSummary({
      ...empty,
      trips: [
        trip({ distanceKm: 500, startDateKey: '2026-07-10' }),
        trip({ status: 'day_off', startDateKey: '2026-07-11' }),
      ],
      // A diaria da folga e dinheiro que saiu: continua nos gastos do periodo.
      expenses: [expense({ amountCents: 30_000, dateKey: '2026-07-11' })],
    })
    expect(summary.tripCount).toBe(1)
    expect(summary.workedDays).toBe(1)
    expect(summary.totalKm).toBe(500)
    expect(summary.totalExpensesCents).toBe(30_000)
  })

  it('filtra por veiculo', () => {
    const summary = calculateFinancialSummary({
      ...empty,
      period: { ...JULHO, vehicleId: 'v1' },
      revenues: [
        revenue({ amountCents: 100_000, vehicleId: 'v1' }),
        revenue({ amountCents: 700_000, vehicleId: 'v2' }),
      ],
      trips: [
        trip({ distanceKm: 300, vehicleId: 'v1' }),
        trip({ distanceKm: 800, vehicleId: 'v2' }),
      ],
    })
    expect(summary.revenueCents).toBe(100_000)
    expect(summary.totalKm).toBe(300)
  })
})

describe('dias trabalhados (§29)', () => {
  it('conta dias distintos, nao lancamentos', () => {
    const summary = calculateFinancialSummary({
      ...empty,
      revenues: [
        revenue({ dateKey: '2026-07-05' }),
        revenue({ dateKey: '2026-07-05' }),
        revenue({ dateKey: '2026-07-06' }),
      ],
    })
    expect(summary.workedDays).toBe(2)
  })

  it('conta o intervalo inteiro de uma viagem de varios dias', () => {
    const summary = calculateFinancialSummary({
      ...empty,
      trips: [trip({ startDateKey: '2026-07-10', endDateKey: '2026-07-13' })],
    })
    expect(summary.workedDays).toBe(4)
  })

  it('nao deixa viagem que atravessa o mes inflar a contagem', () => {
    const summary = calculateFinancialSummary({
      ...empty,
      trips: [trip({ startDateKey: '2026-07-30', endDateKey: '2026-08-20' })],
    })
    expect(summary.workedDays).toBe(2)
  })

  it('nao confunde dia trabalhado com dia corrido', () => {
    const summary = calculateFinancialSummary({
      ...empty,
      revenues: [revenue({ dateKey: '2026-07-05', amountCents: 310_000 })],
    })
    expect(summary.workedDays).toBe(1)
    expect(summary.calendarDays).toBe(31)
    expect(summary.revenuePerWorkedDayCents).toBe(310_000)
    expect(summary.revenuePerCalendarDayCents).toBe(10_000)
  })
})

describe('cenarios de borda (§79)', () => {
  it('periodo sem nenhum lancamento', () => {
    const summary = calculateFinancialSummary(empty)
    expect(summary.revenueCents).toBe(0)
    expect(summary.totalExpensesCents).toBe(0)
    expect(summary.profitCents).toBe(0)
    expect(summary.profitMarginPct).toBeNull()
    expect(summary.profitPerKmCents).toBeNull()
    expect(summary.workedDays).toBe(0)
  })

  it('receita zero devolve margem null, nao NaN (§26)', () => {
    const summary = calculateFinancialSummary({
      ...empty,
      expenses: [expense({ amountCents: 50_000 })],
    })
    expect(summary.profitCents).toBe(-50_000)
    expect(summary.profitMarginPct).toBeNull()
    expect(formatPercent(summary.profitMarginPct)).toBe('—')
  })

  it('km zero devolve null e a UI mostra travessao', () => {
    const summary = calculateFinancialSummary({
      ...empty,
      revenues: [revenue({ amountCents: 100_000 })],
      trips: [trip({ distanceKm: 0 })],
    })
    expect(summary.profitPerKmCents).toBeNull()
    expect(money(summary.profitPerKmCents)).toBe('—')
  })

  it('horas zero devolve null', () => {
    const summary = calculateFinancialSummary({
      ...empty,
      revenues: [revenue({ amountCents: 100_000 })],
      trips: [trip({ distanceKm: 100 })],
    })
    expect(summary.profitPerHourCents).toBeNull()
  })

  it('sem despesas o lucro e a receita inteira', () => {
    const summary = calculateFinancialSummary({
      ...empty,
      revenues: [revenue({ amountCents: 100_000 })],
    })
    expect(summary.profitCents).toBe(100_000)
    expect(summary.profitMarginPct).toBe(100)
  })

  it('prejuizo mantem sinal negativo em todas as metricas', () => {
    const summary = calculateFinancialSummary({
      ...empty,
      revenues: [revenue({ amountCents: 100_000 })],
      expenses: [expense({ amountCents: 300_000 })],
      trips: [trip({ distanceKm: 1000, workedHours: 10 })],
    })
    expect(summary.profitCents).toBe(-200_000)
    expect(summary.profitMarginPct).toBe(-200)
    expect(summary.profitPerKmCents).toBe(-200)
    expect(summary.profitPerHourCents).toBe(-20_000)
  })

  it('campos opcionais nulos nao viram NaN', () => {
    const summary = calculateFinancialSummary({
      ...empty,
      trips: [trip({}), trip({ distanceKm: 100 })],
    })
    expect(summary.totalKm).toBe(100)
    expect(summary.workedHours).toBe(0)
    expect(Number.isNaN(summary.totalKm)).toBe(false)
  })
})

describe('distribuicao de custos (§9)', () => {
  const slices = calculateCostDistribution({
    period: JULHO,
    categories: CATEGORIES,
    expenses: [
      expense({ categoryId: 'cat-diesel', amountCents: 600_000 }),
      expense({ categoryId: 'cat-pedagio', amountCents: 300_000 }),
      expense({ categoryId: 'cat-multa', amountCents: 100_000 }),
    ],
  })

  it('ordena da maior para a menor', () => {
    expect(slices.map((s) => s.name)).toEqual(['Diesel', 'Pedágio', 'Multas'])
  })

  it('calcula o percentual de cada categoria', () => {
    expect(slices[0].percent).toBe(60)
    expect(slices[1].percent).toBe(30)
    expect(slices[2].percent).toBe(10)
  })

  it('devolve lista vazia sem despesas', () => {
    expect(
      calculateCostDistribution({ period: JULHO, categories: CATEGORIES, expenses: [] })
    ).toEqual([])
  })
})

describe('rentabilidade por viagem (§30)', () => {
  it('calcula lucro, margem e lucro/km', () => {
    const result = calculateTripProfitability(
      { id: 't1', distanceKm: 1000, workedHours: 20 },
      [revenue({ amountCents: 500_000, tripId: 't1' })],
      [
        expense({ amountCents: 200_000, tripId: 't1' }),
        expense({ amountCents: 100_000, tripId: 't1' }),
      ]
    )
    expect(result.revenueCents).toBe(500_000)
    expect(result.expensesCents).toBe(300_000)
    expect(result.profitCents).toBe(200_000)
    expect(result.marginPct).toBe(40)
    expect(result.profitPerKmCents).toBe(200)
    expect(result.profitPerHourCents).toBe(10_000)
  })

  it('viagem sem km nao quebra', () => {
    const result = calculateTripProfitability(
      { id: 't1' },
      [revenue({ amountCents: 100_000 })],
      []
    )
    expect(result.profitPerKmCents).toBeNull()
    expect(money(result.profitPerKmCents)).toBe('—')
  })

  it('viagem sem receita tem margem null', () => {
    const result = calculateTripProfitability({ id: 't1' }, [], [
      expense({ amountCents: 50_000 }),
    ])
    expect(result.profitCents).toBe(-50_000)
    expect(result.marginPct).toBeNull()
  })

  it('em lote, atribui cada lancamento a sua viagem', () => {
    const trips = [trip({ id: 't1', distanceKm: 100 }), trip({ id: 't2', distanceKm: 200 })]
    const map = calculateTripsProfitability(
      trips,
      [
        revenue({ tripId: 't1', amountCents: 100_000 }),
        revenue({ tripId: 't2', amountCents: 300_000 }),
        revenue({ amountCents: 999_999 }), // sem viagem: nao entra em nenhuma
      ],
      [expense({ tripId: 't2', amountCents: 50_000 })]
    )
    expect(map.get('t1')?.profitCents).toBe(100_000)
    expect(map.get('t2')?.profitCents).toBe(250_000)
  })
})

describe('percentChange', () => {
  it('calcula crescimento', () => {
    expect(percentChange(150, 100)).toBe(50)
  })

  it('calcula queda', () => {
    expect(percentChange(80, 100)).toBe(-20)
  })

  it('devolve null quando o periodo anterior e zero', () => {
    expect(percentChange(100, 0)).toBeNull()
  })
})
