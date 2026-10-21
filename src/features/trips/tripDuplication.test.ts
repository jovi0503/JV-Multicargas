import { describe, expect, it } from 'vitest'
import {
  duplicateExpense,
  duplicateRevenue,
  duplicateTrip,
  isCopyableExpense,
} from './tripDuplication'
import type { Expense, Revenue, Trip } from '@/types'

const audit = { createdAt: new Date(), updatedAt: new Date() }
const HOJE = '2026-08-21'

const trip = (over: Partial<Trip> = {}): Trip => ({
  id: 't1',
  code: 'V-0006',
  name: 'SERRINHA',
  startDateKey: '2026-08-05',
  vehicleId: 'v1',
  driverId: 'd1',
  distanceKm: 140,
  workedHours: 9,
  weightTons: 32.5,
  status: 'completed',
  ...audit,
  ...over,
})

const revenue = (over: Partial<Revenue> = {}): Revenue => ({
  id: 'r1',
  dateKey: '2026-08-05',
  amountCents: 129_530,
  description: 'Frete Serrinha',
  tripId: 't1',
  status: 'received',
  receivedAtKey: '2026-08-05',
  ...audit,
  ...over,
})

const expense = (over: Partial<Expense> = {}): Expense => ({
  id: 'e1',
  dateKey: '2026-08-05',
  amountCents: 30_000,
  categoryId: 'motorista',
  description: 'Diária',
  tripId: 't1',
  ...audit,
  ...over,
})

describe('duplicateTrip', () => {
  it('nasce na data nova, não na da origem', () => {
    const copy = duplicateTrip(trip(), 'V-0013', HOJE)
    expect(copy.startDateKey).toBe(HOJE)
    expect(copy.code).toBe('V-0013')
  })

  it('copia rota, veículo, motorista, km, horas e toneladas', () => {
    const copy = duplicateTrip(trip(), 'V-0013', HOJE)
    expect(copy).toMatchObject({
      name: 'SERRINHA',
      vehicleId: 'v1',
      driverId: 'd1',
      distanceKm: 140,
      workedHours: 9,
      weightTons: 32.5,
      status: 'completed',
    })
  })

  it('viagem de um dia continua de um dia', () => {
    const copy = duplicateTrip(trip({ endDateKey: '2026-08-05' }), 'V-0013', HOJE)
    expect(copy.endDateKey).toBe(HOJE)
  })

  it('preserva a duração de uma viagem de três dias', () => {
    const copy = duplicateTrip(
      trip({ startDateKey: '2026-08-05', endDateKey: '2026-08-07' }),
      'V-0013',
      HOJE
    )
    expect(copy.endDateKey).toBe('2026-08-23')
  })

  it('sem término na origem, a cópia também fica sem', () => {
    expect(duplicateTrip(trip(), 'V-0013', HOJE).endDateKey).toBeUndefined()
  })
})

describe('duplicateRevenue', () => {
  it('leva o valor e joga a data para o dia da cópia', () => {
    const copy = duplicateRevenue(revenue(), 't2', HOJE)
    expect(copy.amountCents).toBe(129_530)
    expect(copy.dateKey).toBe(HOJE)
    expect(copy.tripId).toBe('t2')
  })

  it('recebida na origem é recebida na data nova, não na antiga', () => {
    // Manter 05/08 colocaria o dinheiro entrando antes da viagem existir.
    expect(duplicateRevenue(revenue(), 't2', HOJE).receivedAtKey).toBe(HOJE)
  })

  it('pendente não ganha data de recebimento', () => {
    const copy = duplicateRevenue(
      revenue({ status: 'pending', receivedAtKey: undefined }),
      't2',
      HOJE
    )
    expect(copy.receivedAtKey).toBeUndefined()
  })
})

describe('duplicateExpense', () => {
  it('leva valor, categoria e a data da cópia', () => {
    const copy = duplicateExpense(expense(), 't2', HOJE)
    expect(copy).toMatchObject({
      amountCents: 30_000,
      categoryId: 'motorista',
      dateKey: HOJE,
      tripId: 't2',
    })
  })

  it('nunca carrega o vínculo de origem', () => {
    const copy = duplicateExpense(
      expense({ sourceCollection: 'fuelLogs', sourceId: 'f1' }),
      't2',
      HOJE
    )
    expect(copy).not.toHaveProperty('sourceId')
    expect(copy).not.toHaveProperty('sourceCollection')
  })
})

describe('isCopyableExpense (§18 — não duplicar dinheiro de outro registro)', () => {
  it('despesa lançada na mão é copiável', () => {
    expect(isCopyableExpense(expense())).toBe(true)
  })

  it('despesa de abastecimento não é copiável', () => {
    // Copiar fabricaria um diesel que ninguém abasteceu.
    expect(
      isCopyableExpense(expense({ sourceCollection: 'fuelLogs', sourceId: 'f1' }))
    ).toBe(false)
  })

  it('despesa de manutenção não é copiável', () => {
    expect(
      isCopyableExpense(
        expense({ sourceCollection: 'maintenanceRecords', sourceId: 'm1' })
      )
    ).toBe(false)
  })
})
