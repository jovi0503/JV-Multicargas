import { describe, expect, it } from 'vitest'
import { calculateFinancialSummary } from './financialCalculations'
import {
  buildFuelExpense,
  currentOdometerKm,
  pricePerLiterCents,
} from '@/features/fuel/fuelService'
import {
  buildMaintenanceExpense,
  isMaintenanceDue,
  maintenanceFromLooseExpenses,
} from '@/features/maintenance/maintenanceService'
import type { Expense, ExpenseCategory } from '@/types'

const audit = { createdAt: new Date(), updatedAt: new Date() }
const JULHO = { startDateKey: '2026-07-01', endDateKey: '2026-07-31' }

const CATEGORIES: ExpenseCategory[] = [
  {
    id: 'diesel',
    name: 'Diesel',
    slug: 'diesel',
    kind: 'operational',
    active: true,
    isSystem: true,
    ...audit,
  },
  {
    id: 'manutencao',
    name: 'Manutenção',
    slug: 'manutencao',
    kind: 'operational',
    active: true,
    isSystem: true,
    ...audit,
  },
]

const asExpense = (built: ReturnType<typeof buildFuelExpense>, id: string): Expense => ({
  id,
  ...built,
  ...audit,
})

describe('abastecimento vira despesa de Diesel (§18)', () => {
  const fuelLog = {
    dateKey: '2026-07-10',
    vehicleId: 'v1',
    liters: 257.45,
    totalAmountCents: 159_320,
    stationName: 'Posto Graal',
    fullTank: true,
  }

  it('a despesa carrega exatamente o valor pago', () => {
    const expense = buildFuelExpense(fuelLog, 'diesel')
    expect(expense.amountCents).toBe(159_320)
  })

  it('nao recalcula o valor a partir de litros x preco', () => {
    // 159320 / 257.45 = 618,84... centavos/L. Recompor litros x preco
    // arredondado daria 159.317 ou 159.323 — centavos de diferenca entre o que
    // o posto cobrou e o que o sistema conta como gasto.
    const perLiter = pricePerLiterCents(fuelLog)!
    const recomposed = Math.round(perLiter) * fuelLog.liters
    expect(Math.round(recomposed)).not.toBe(fuelLog.totalAmountCents)
    expect(buildFuelExpense(fuelLog, 'diesel').amountCents).toBe(fuelLog.totalAmountCents)
  })

  it('cai na categoria informada e leva veiculo e viagem junto', () => {
    const expense = buildFuelExpense({ ...fuelLog, tripId: 't1' }, 'diesel')
    expect(expense.categoryId).toBe('diesel')
    expect(expense.vehicleId).toBe('v1')
    expect(expense.tripId).toBe('t1')
    expect(expense.vendorName).toBe('Posto Graal')
  })

  it('o gasto entra no resumo UMA vez, nao duas', () => {
    // O abastecimento nao tem valor proprio no resumo: so a despesa que ele
    // gerou entra na conta. Se algum dia o FuelLog passar a ser somado
    // tambem, este numero dobra e o teste quebra.
    const summary = calculateFinancialSummary({
      period: JULHO,
      revenues: [],
      expenses: [asExpense(buildFuelExpense(fuelLog, 'diesel'), 'e1')],
      categories: CATEGORIES,
      trips: [],
    })
    expect(summary.totalExpensesCents).toBe(159_320)
    expect(summary.operationalCostsCents).toBe(159_320)
  })

  it('preco por litro e derivado e vira null sem litros', () => {
    expect(pricePerLiterCents({ liters: 100, totalAmountCents: 62_000 })).toBe(620)
    expect(pricePerLiterCents({ liters: 0, totalAmountCents: 62_000 })).toBeNull()
  })
})

describe('manutencao vira despesa quando tem valor (§19)', () => {
  const base = {
    dateKey: '2026-07-12',
    vehicleId: 'v1',
    type: 'oleo' as const,
    description: 'Troca de óleo e filtros',
    workshopName: 'Diesel Center',
  }

  it('com valor, gera despesa com o mesmo montante', () => {
    const expense = buildMaintenanceExpense({ ...base, amountCents: 184_000 }, 'manutencao')
    expect(expense?.amountCents).toBe(184_000)
    expect(expense?.categoryId).toBe('manutencao')
    expect(expense?.description).toBe('Óleo — Troca de óleo e filtros')
  })

  it('sem valor, nao gera despesa nenhuma', () => {
    // Garantia ou serviço feito pelo próprio motorista é registro operacional,
    // não gasto. Uma despesa de R$ 0,00 sujaria o extrato.
    expect(buildMaintenanceExpense(base, 'manutencao')).toBeNull()
    expect(buildMaintenanceExpense({ ...base, amountCents: 0 }, 'manutencao')).toBeNull()
  })

  it('o gasto entra no resumo uma vez', () => {
    const built = buildMaintenanceExpense({ ...base, amountCents: 184_000 }, 'manutencao')!
    const summary = calculateFinancialSummary({
      period: JULHO,
      revenues: [],
      expenses: [{ id: 'e1', ...built, ...audit }],
      categories: CATEGORIES,
      trips: [],
    })
    expect(summary.totalExpensesCents).toBe(184_000)
  })
})

describe('alerta de proxima revisao (§19)', () => {
  it('vence pela data', () => {
    expect(isMaintenanceDue({ nextDueDateKey: '2026-08-01' }, '2026-08-07')).toBe(true)
    expect(isMaintenanceDue({ nextDueDateKey: '2026-09-01' }, '2026-08-07')).toBe(false)
  })

  it('vence pelo odometro do veiculo', () => {
    expect(isMaintenanceDue({ nextDueOdometerKm: 500_000 }, '2026-08-07', 501_000)).toBe(true)
    expect(isMaintenanceDue({ nextDueOdometerKm: 500_000 }, '2026-08-07', 480_000)).toBe(false)
  })

  it('vence pelo que chegar primeiro', () => {
    const record = { nextDueDateKey: '2026-12-01', nextDueOdometerKm: 500_000 }
    expect(isMaintenanceDue(record, '2026-08-07', 501_000)).toBe(true)
  })

  it('sem odometro do veiculo nao inventa vencimento', () => {
    expect(isMaintenanceDue({ nextDueOdometerKm: 500_000 }, '2026-08-07', undefined)).toBe(false)
  })

  it('sem proxima revisao marcada, nunca vence', () => {
    expect(isMaintenanceDue({}, '2026-08-07', 999_999)).toBe(false)
  })
})

describe('despesa de Manutencao lancada em Despesas aparece em Manutencoes', () => {
  const expense = (over: Partial<Expense>): Expense => ({
    id: 'e1',
    dateKey: '2026-10-13',
    amountCents: 30_000,
    categoryId: 'manutencao',
    description: 'Ar condicionado',
    ...audit,
    ...over,
  })

  it('so a avulsa: outra categoria e a ja vinculada ficam de fora', () => {
    const rows = maintenanceFromLooseExpenses(
      [
        expense({}),
        expense({ id: 'e2', categoryId: 'diesel' }),
        expense({ id: 'e3', sourceCollection: 'maintenanceRecords', sourceId: 'm1' }),
      ],
      'manutencao'
    )
    expect(rows).toHaveLength(1)
    // id vazio = ainda nao e registro; expenseId e o que faz salvar adotar a despesa
    expect(rows[0]).toMatchObject({ id: '', expenseId: 'e1', amountCents: 30_000 })
  })

  it('sem categoria Manutencao nada aparece', () => {
    expect(maintenanceFromLooseExpenses([expense({})], undefined)).toEqual([])
  })
})

describe('km atual do veiculo segue o abastecimento', () => {
  it('pega o maior odometro, ignorando abastecimento sem odometro', () => {
    expect(
      currentOdometerKm(570_000, [{ odometerKm: 578_147 }, {}, { odometerKm: 575_000 }])
    ).toBe(578_147)
  })

  it('cadastro mais novo que o ultimo abastecimento vence', () => {
    expect(currentOdometerKm(580_000, [{ odometerKm: 578_147 }])).toBe(580_000)
  })

  it('sem nenhum numero devolve undefined, nao zero', () => {
    expect(currentOdometerKm(undefined, [{}])).toBeUndefined()
  })
})
