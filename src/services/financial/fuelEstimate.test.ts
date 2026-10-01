import { describe, expect, it } from 'vitest'
import {
  estimateTripFuel,
  estimateTripsFuel,
  hasRealDiesel,
  fuelGapCents,
  reconcileTripFuel as estimateTripFuelReconcile,
} from './fuelEstimate'
import type { FuelEfficiency } from './reportCalculations'
import type { Expense, Trip } from '@/types'

const audit = { createdAt: new Date(), updatedAt: new Date() }

const trip = (over: Partial<Trip> = {}): Trip => ({
  id: 't1',
  code: 'V-0014',
  startDateKey: '2026-08-24',
  status: 'completed',
  distanceKm: 140,
  vehicleId: 'bs01',
  ...audit,
  ...over,
})

const expense = (over: Partial<Expense> = {}): Expense => ({
  id: 'e1',
  dateKey: '2026-08-24',
  amountCents: 30_000,
  categoryId: 'motorista',
  tripId: 't1',
  ...audit,
  ...over,
})

// Historico real do cliente: 1.400 km com 457,95 L entre dois tanques cheios.
const eff = (kmPerLiter: number | null, vehicleId = 'bs01'): Map<string, FuelEfficiency> =>
  new Map([[vehicleId, { vehicleId, distanceKm: 1400, liters: 457.95, kmPerLiter, measurements: 1 }]])

// Fracao exata, nao o 3,0571 arredondado: arredondar aqui muda o centavo final.
const MEDIDO = 1400 / 457.95 // 3,057 km/L
const PRECO = 660 // R$ 6,60/L em centavos
const ESPERADO = 30_225 // 140 km -> 45,795 L -> R$ 302,25

const base = {
  efficiency: eff(MEDIDO),
  fleetKmPerLiter: MEDIDO,
  pricePerLiterCents: PRECO,
  tripExpenses: [] as Expense[],
  dieselCategoryId: 'diesel',
}

describe('estimateTripFuel', () => {
  it('estima o diesel da viagem pelo consumo medido', () => {
    const e = estimateTripFuel({ trip: trip(), ...base })
    // 140 km / 3,057 km/L = 45,795 L * R$ 6,60 = R$ 302,25
    expect(e?.cents).toBe(ESPERADO)
    expect(e?.liters).toBeCloseTo(45.79, 1)
    expect(e?.basis).toBe('vehicle')
  })

  it('usa a media da frota quando o veiculo nao tem medicao propria', () => {
    const e = estimateTripFuel({
      trip: trip({ vehicleId: 'outro' }),
      ...base,
      efficiency: eff(MEDIDO),
    })
    expect(e?.basis).toBe('fleet')
    expect(e?.cents).toBe(ESPERADO)
  })

  it('nao estima quando a viagem ja tem diesel lancado', () => {
    // O tanque real ja esta na viagem; somar a estimativa contaria duas vezes.
    const e = estimateTripFuel({
      trip: trip(),
      ...base,
      tripExpenses: [expense({ categoryId: 'diesel', amountCents: 302_247 })],
    })
    expect(e).toBeNull()
  })

  it('outras despesas na viagem nao impedem a estimativa', () => {
    const e = estimateTripFuel({
      trip: trip(),
      ...base,
      tripExpenses: [expense({ categoryId: 'motorista' })],
    })
    expect(e?.cents).toBe(ESPERADO)
  })
})

describe('estimateTripFuel — falta de dado vira null, nunca chute', () => {
  it('sem quilometragem', () => {
    expect(estimateTripFuel({ trip: trip({ distanceKm: undefined }), ...base })).toBeNull()
    expect(estimateTripFuel({ trip: trip({ distanceKm: 0 }), ...base })).toBeNull()
  })

  it('sem preco de diesel no historico', () => {
    expect(
      estimateTripFuel({ trip: trip(), ...base, pricePerLiterCents: null })
    ).toBeNull()
  })

  it('sem consumo medido em lugar nenhum', () => {
    expect(
      estimateTripFuel({
        trip: trip(),
        ...base,
        efficiency: eff(null),
        fleetKmPerLiter: null,
      })
    ).toBeNull()
  })

  it('consumo zero nao vira divisao por zero', () => {
    expect(
      estimateTripFuel({ trip: trip(), ...base, efficiency: eff(0), fleetKmPerLiter: 0 })
    ).toBeNull()
  })
})

describe('hasRealDiesel', () => {
  it('sem categoria de diesel configurada, nao afirma que tem', () => {
    expect(hasRealDiesel([expense({ categoryId: 'diesel' })], undefined)).toBe(false)
  })

  it('encontra o diesel entre outras despesas', () => {
    expect(
      hasRealDiesel(
        [expense({ categoryId: 'motorista' }), expense({ id: 'e2', categoryId: 'diesel' })],
        'diesel'
      )
    ).toBe(true)
  })
})

describe('estimateTripsFuel — lote', () => {
  it('estima so as viagens sem diesel proprio', () => {
    const comDiesel = trip({ id: 't2', code: 'V-0011', distanceKm: 320 })
    const result = estimateTripsFuel({
      trips: [trip(), comDiesel],
      expenses: [expense({ id: 'e9', tripId: 't2', categoryId: 'diesel' })],
      efficiency: eff(MEDIDO),
      fleetKmPerLiter: MEDIDO,
      pricePerLiterCents: PRECO,
      dieselCategoryId: 'diesel',
    })

    expect(result.get('t1')?.cents).toBe(ESPERADO)
    expect(result.has('t2')).toBe(false)
  })

  it('viagem sem km fica de fora do mapa', () => {
    const result = estimateTripsFuel({
      trips: [trip({ distanceKm: undefined })],
      expenses: [],
      efficiency: eff(MEDIDO),
      fleetKmPerLiter: MEDIDO,
      pricePerLiterCents: PRECO,
      dieselCategoryId: 'diesel',
    })
    expect(result.size).toBe(0)
  })
})

/** Atalho: a base padrao, trocando so o que o teste precisa. */
const estimateBase = (over: Partial<typeof base>) =>
  estimateTripFuelReconcile({ trip: trip(), ...base, ...over })

describe('reconcileTripFuel — lançado vs esperado', () => {
  const diesel = (cents: number, id = 'd1'): Expense =>
    expense({ id, categoryId: 'diesel', amountCents: cents })

  it('diz quanto falta pelo consumo medido', () => {
    // 140 km / 3,057 km/L = 45,795 L x R$ 6,60 = R$ 302,25 esperados.
    const r = estimateBase({ tripExpenses: [diesel(20_000)] })
    expect(r?.spentCents).toBe(20_000)
    expect(r?.expectedCents).toBe(ESPERADO)
    expect(r?.missingCents).toBe(ESPERADO - 20_000)
  })

  it('lançado a mais devolve diferença negativa', () => {
    const r = estimateBase({ tripExpenses: [diesel(50_000)] })
    expect(r!.missingCents).toBeLessThan(0)
  })

  it('soma vários abastecimentos da mesma viagem', () => {
    const r = estimateBase({
      tripExpenses: [diesel(10_000, 'a'), diesel(15_000, 'b')],
    })
    expect(r?.spentCents).toBe(25_000)
  })

  it('ignora despesa que não é diesel', () => {
    const r = estimateBase({
      tripExpenses: [diesel(20_000), expense({ id: 'x', categoryId: 'motorista' })],
    })
    expect(r?.spentCents).toBe(20_000)
  })

  it('sem diesel lançado não há o que conferir', () => {
    // Esse caso é do estimateTripFuel, não daqui.
    expect(estimateBase({ tripExpenses: [] })).toBeNull()
  })
})

describe('reconcileTripFuel — divergência de consumo', () => {
  const diesel = (cents: number): Expense =>
    expense({ id: 'd1', categoryId: 'diesel', amountCents: cents })

  it('consumo compatível não dispara aviso', () => {
    // Gastou o esperado: consumo implícito == medido.
    const r = estimateBase({ tripExpenses: [diesel(ESPERADO)] })
    expect(r?.divergent).toBe(false)
    expect(r?.impliedKmPerLiter).toBeCloseTo(MEDIDO, 2)
  })

  it('gasto muito abaixo do esperado dispara aviso', () => {
    // Metade do diesel esperado => consumo implícito é o dobro do medido.
    const r = estimateBase({ tripExpenses: [diesel(Math.round(ESPERADO / 2))] })
    expect(r?.divergent).toBe(true)
    expect(r!.impliedKmPerLiter).toBeGreaterThan(r!.measuredKmPerLiter)
  })

  it('viagem em andamento com diesel ainda incompleto não dispara aviso', () => {
    // Mesmo cenario do teste acima (metade do diesel esperado), mas em
    // andamento: a viagem ainda nao fechou, entao faltar diesel e normal —
    // o motorista nao abasteceu o trajeto todo ainda.
    const r = estimateTripFuelReconcile({
      trip: trip({ status: 'in_progress' }),
      ...base,
      tripExpenses: [diesel(Math.round(ESPERADO / 2))],
    })
    expect(r?.missingCents).toBeGreaterThan(0)
    expect(r?.divergent).toBe(false)
  })

  it('viagem em andamento com diesel lançado a mais dispara aviso mesmo assim', () => {
    // Gastou mais que o trajeto INTEIRO deveria consumir, mesmo sem ter
    // terminado — isso e suspeito em qualquer momento (foi o caso da V-0006).
    const r = estimateTripFuelReconcile({
      trip: trip({ status: 'in_progress' }),
      ...base,
      tripExpenses: [diesel(ESPERADO * 3)],
    })
    expect(r?.missingCents).toBeLessThan(0)
    expect(r?.divergent).toBe(true)
  })

  it('caso real do ST01-6X2: medição errada aparece como divergência', () => {
    // 2.598 km, R$ 5.820,42 de diesel a R$ 6,49/L => 2,90 km/L implícito.
    // A medição dos abastecimentos deu 1,34 km/L — mais que o dobro.
    const r = estimateTripFuelReconcile({
      trip: trip({ distanceKm: 2598 }),
      efficiency: eff(1.34),
      fleetKmPerLiter: 1.34,
      pricePerLiterCents: 649,
      tripExpenses: [diesel(582_042)],
      dieselCategoryId: 'diesel',
    })
    expect(r?.impliedKmPerLiter).toBeCloseTo(2.9, 1)
    expect(r?.divergent).toBe(true)
  })
})

describe('fuelGapCents — quanto somar para o diesel ficar completo', () => {
  const estimativa = { cents: 30_225 } as never
  const conferencia = (missing: number) => ({ missingCents: missing }) as never

  it('sem diesel lançado, soma a estimativa inteira', () => {
    expect(fuelGapCents(estimativa, undefined)).toBe(30_225)
  })

  it('com diesel parcial, soma só o que falta', () => {
    expect(fuelGapCents(undefined, conferencia(6_779_36))).toBe(677_936)
  })

  it('gastou mais que o esperado: não subtrai', () => {
    // O lançado é real; o esperado é que era estimativa.
    expect(fuelGapCents(undefined, conferencia(-50_000))).toBe(0)
  })

  it('sem base nenhuma, não mexe no número', () => {
    expect(fuelGapCents(undefined, undefined)).toBe(0)
  })
})
