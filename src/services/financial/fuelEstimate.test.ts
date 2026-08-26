import { describe, expect, it } from 'vitest'
import { estimateTripFuel, estimateTripsFuel, hasRealDiesel } from './fuelEstimate'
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
  tripExpenses: [],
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
