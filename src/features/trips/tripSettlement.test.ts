import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Revenue, Trip } from '@/types'

const tripGet = vi.fn()
const listByTrip = vi.fn()
const markReceived = vi.fn()

vi.mock('./tripService', () => ({ tripService: { get: (...a: unknown[]) => tripGet(...a) } }))
vi.mock('@/features/revenues/revenueService', () => ({
  revenueService: {
    listByTrip: (...a: unknown[]) => listByTrip(...a),
    markReceived: (...a: unknown[]) => markReceived(...a),
  },
}))

import { settleRevenuesOnCompletion } from './tripSettlement'

const audit = { createdAt: new Date(), updatedAt: new Date() }
const HOJE = '2026-11-03'

const trip = (status: Trip['status']): Trip => ({
  id: 't1',
  code: 'V-0009',
  startDateKey: '2026-10-20',
  status,
  ...audit,
})

const revenue = (id: string, status: Revenue['status']): Revenue => ({
  id,
  dateKey: '2026-10-20',
  amountCents: 700_000,
  status,
  tripId: 't1',
  ...audit,
})

beforeEach(() => {
  tripGet.mockReset()
  listByTrip.mockReset()
  markReceived.mockReset()
})

describe('settleRevenuesOnCompletion', () => {
  it('ao concluir, as receitas pendentes viram recebidas na data de hoje', async () => {
    tripGet.mockResolvedValue(trip('in_progress'))
    listByTrip.mockResolvedValue([revenue('r1', 'pending'), revenue('r2', 'pending')])

    const count = await settleRevenuesOnCompletion('ws', 't1', 'completed', HOJE)

    expect(count).toBe(2)
    expect(markReceived).toHaveBeenCalledWith('ws', ['r1', 'r2'], HOJE)
  })

  it('so mexe nas pendentes: recebida, atrasada e cancelada ficam como estao', async () => {
    tripGet.mockResolvedValue(trip('planned'))
    listByTrip.mockResolvedValue([
      revenue('r1', 'pending'),
      revenue('r2', 'received'),
      revenue('r3', 'overdue'),
      revenue('r4', 'canceled'),
    ])

    await settleRevenuesOnCompletion('ws', 't1', 'completed', HOJE)

    expect(markReceived).toHaveBeenCalledWith('ws', ['r1'], HOJE)
  })

  it('viagem que ja estava concluida nao e transicao: nao mexe em receita', async () => {
    tripGet.mockResolvedValue(trip('completed'))

    const count = await settleRevenuesOnCompletion('ws', 't1', 'completed', HOJE)

    expect(count).toBe(0)
    expect(listByTrip).not.toHaveBeenCalled()
    expect(markReceived).not.toHaveBeenCalled()
  })

  it('outro status novo nao recebe nada, nem le a viagem', async () => {
    for (const next of ['planned', 'in_progress', 'day_off', 'canceled'] as const) {
      expect(await settleRevenuesOnCompletion('ws', 't1', next, HOJE)).toBe(0)
    }
    expect(tripGet).not.toHaveBeenCalled()
    expect(markReceived).not.toHaveBeenCalled()
  })

  it('concluir sem receita pendente nao grava nada', async () => {
    tripGet.mockResolvedValue(trip('in_progress'))
    listByTrip.mockResolvedValue([revenue('r1', 'received')])

    expect(await settleRevenuesOnCompletion('ws', 't1', 'completed', HOJE)).toBe(0)
    expect(markReceived).not.toHaveBeenCalled()
  })

  it('viagem inexistente nao quebra', async () => {
    tripGet.mockResolvedValue(null)

    expect(await settleRevenuesOnCompletion('ws', 'sumiu', 'completed', HOJE)).toBe(0)
    expect(markReceived).not.toHaveBeenCalled()
  })
})
