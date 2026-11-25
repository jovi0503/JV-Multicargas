import { describe, expect, it } from 'vitest'
import {
  averageProfitPerTrip,
  calculateDestinationProfitability,
  calculateFuelEfficiency,
  calculateFuelSegments,
  calculateVehicleProfitability,
  rankTripsByProfit,
} from './reportCalculations'
import type { Expense, FuelLog, Revenue, Trip, Vehicle } from '@/types'

const audit = { createdAt: new Date(), updatedAt: new Date() }

let seq = 0
const id = () => `id-${++seq}`

const trip = (partial: Partial<Trip> = {}): Trip => ({
  id: id(),
  code: 'V-0001',
  startDateKey: '2026-07-10',
  status: 'completed',
  ...audit,
  ...partial,
})

const revenue = (tripId: string, amountCents: number): Revenue => ({
  id: id(),
  dateKey: '2026-07-10',
  amountCents,
  status: 'received',
  tripId,
  ...audit,
})

const expense = (tripId: string, amountCents: number): Expense => ({
  id: id(),
  dateKey: '2026-07-10',
  amountCents,
  categoryId: 'diesel',
  tripId,
  ...audit,
})

const fuel = (partial: Partial<FuelLog> & { vehicleId: string }): FuelLog => ({
  id: id(),
  dateKey: '2026-07-10',
  liters: 0,
  totalAmountCents: 0,
  fullTank: true,
  ...audit,
  ...partial,
})

describe('ranking de viagens (§24)', () => {
  const boa = trip({ distanceKm: 1000, destination: 'Barreiras' })
  const ruim = trip({ distanceKm: 500, destination: 'Itaberaba' })
  const cancelada = trip({ distanceKm: 900, status: 'canceled', destination: 'Aracaju' })

  const ranked = rankTripsByProfit(
    [ruim, boa, cancelada],
    [revenue(boa.id, 500_000), revenue(ruim.id, 100_000), revenue(cancelada.id, 900_000)],
    [expense(boa.id, 200_000), expense(ruim.id, 150_000)]
  )

  it('ordena da mais lucrativa para a menos', () => {
    expect(ranked.map((r) => r.trip.id)).toEqual([boa.id, ruim.id])
  })

  it('exclui viagem cancelada', () => {
    expect(ranked.some((r) => r.trip.id === cancelada.id)).toBe(false)
  })

  it('mantem prejuizo com sinal negativo', () => {
    expect(ranked[1].result.profitCents).toBe(-50_000)
  })

  it('calcula a media de lucro por viagem', () => {
    // (300.000 + -50.000) / 2
    expect(averageProfitPerTrip(ranked)).toBe(125_000)
  })

  it('media sem viagem nenhuma e null, nao zero', () => {
    expect(averageProfitPerTrip([])).toBeNull()
  })

  it('folga fica fora do ranking: nao vira viagem de prejuizo nem derruba a media', () => {
    const folga = trip({ status: 'day_off', routeLabel: 'Folga' })
    const withDayOff = rankTripsByProfit(
      [ruim, boa, folga],
      [revenue(boa.id, 500_000), revenue(ruim.id, 100_000)],
      [expense(boa.id, 200_000), expense(ruim.id, 150_000), expense(folga.id, 30_000)]
    )
    expect(withDayOff.map((r) => r.trip.id)).toEqual([boa.id, ruim.id])
    expect(averageProfitPerTrip(withDayOff)).toBe(125_000)
  })
})

describe('rentabilidade por destino (§24)', () => {
  const a1 = trip({ destination: 'Barreiras', distanceKm: 800 })
  const a2 = trip({ destination: 'Barreiras', distanceKm: 900 })
  const b1 = trip({ destination: 'Itaberaba', distanceKm: 250 })
  const semDestino = trip({ routeLabel: 'Retorno vazio', distanceKm: 180 })

  const groups = calculateDestinationProfitability(
    rankTripsByProfit(
      [a1, a2, b1, semDestino],
      [
        revenue(a1.id, 500_000),
        revenue(a2.id, 600_000),
        revenue(b1.id, 150_000),
        revenue(semDestino.id, 90_000),
      ],
      [
        expense(a1.id, 300_000),
        expense(a2.id, 350_000),
        expense(b1.id, 100_000),
        expense(semDestino.id, 40_000),
      ]
    )
  )

  it('agrupa viagens do mesmo destino', () => {
    const barreiras = groups.find((g) => g.label === 'Barreiras')!
    expect(barreiras.tripCount).toBe(2)
    expect(barreiras.revenueCents).toBe(1_100_000)
    expect(barreiras.profitCents).toBe(450_000)
    expect(barreiras.distanceKm).toBe(1700)
  })

  it('usa o rotulo da rota quando nao ha destino', () => {
    expect(groups.some((g) => g.label === 'Retorno vazio')).toBe(true)
  })

  it('ordena do destino mais lucrativo para o menos', () => {
    expect(groups[0].label).toBe('Barreiras')
  })

  it('calcula margem e lucro por km do grupo', () => {
    const itaberaba = groups.find((g) => g.label === 'Itaberaba')!
    expect(itaberaba.profitPerKmCents).toBe(200) // 50.000 / 250
    expect(itaberaba.marginPct).toBeCloseTo(33.33, 1)
  })
})

describe('rentabilidade por veiculo (§24)', () => {
  const vehicles: Vehicle[] = [
    { id: 'v1', name: 'Scania', plate: 'AAA1A11', active: true, ...audit },
    { id: 'v2', name: 'Volvo', plate: 'BBB2B22', active: true, ...audit },
  ]
  const t1 = trip({ vehicleId: 'v1', distanceKm: 1000 })
  const t2 = trip({ vehicleId: 'v2', distanceKm: 500 })
  const semVeiculo = trip({ distanceKm: 100 })

  const groups = calculateVehicleProfitability(
    rankTripsByProfit(
      [t1, t2, semVeiculo],
      [revenue(t1.id, 600_000), revenue(t2.id, 300_000), revenue(semVeiculo.id, 50_000)],
      [expense(t1.id, 400_000), expense(t2.id, 100_000), expense(semVeiculo.id, 20_000)]
    ),
    vehicles
  )

  it('resolve o nome do veiculo', () => {
    expect(groups.map((g) => g.label)).toContain('Scania')
    expect(groups.map((g) => g.label)).toContain('Volvo')
  })

  it('calcula o custo por km, que e o que compara frota', () => {
    const scania = groups.find((g) => g.label === 'Scania')!
    expect(scania.costPerKmCents).toBe(400) // 400.000 / 1000
    const volvo = groups.find((g) => g.label === 'Volvo')!
    expect(volvo.costPerKmCents).toBe(200)
  })

  it('nao perde viagem sem veiculo', () => {
    expect(groups.find((g) => g.label === 'Sem veículo')?.tripCount).toBe(1)
  })
})

describe('consumo entre tanques cheios (km/l)', () => {
  it('usa os litros do segundo abastecimento, nao do primeiro', () => {
    // 100.000 -> 100.600 km com 200 L no segundo enchimento = 3 km/l.
    // Se somasse os litros dos dois (150 + 200), daria 1,71 km/l — errado,
    // porque os 150 L do primeiro encheram o tanque ANTES do trecho.
    const result = calculateFuelEfficiency([
      fuel({ vehicleId: 'v1', odometerKm: 100_000, liters: 150 }),
      fuel({ vehicleId: 'v1', odometerKm: 100_600, liters: 200 }),
    ])
    expect(result.get('v1')?.kmPerLiter).toBe(3)
    expect(result.get('v1')?.distanceKm).toBe(600)
    expect(result.get('v1')?.liters).toBe(200)
    expect(result.get('v1')?.measurements).toBe(1)
  })

  it('encadeia varios trechos', () => {
    const result = calculateFuelEfficiency([
      fuel({ vehicleId: 'v1', odometerKm: 100_000, liters: 100 }),
      fuel({ vehicleId: 'v1', odometerKm: 100_500, liters: 200 }),
      fuel({ vehicleId: 'v1', odometerKm: 101_100, liters: 200 }),
    ])
    expect(result.get('v1')?.distanceKm).toBe(1100)
    expect(result.get('v1')?.liters).toBe(400)
    expect(result.get('v1')?.kmPerLiter).toBe(2.75)
  })

  it('ordena por odometro, nao pela ordem de digitacao', () => {
    const result = calculateFuelEfficiency([
      fuel({ vehicleId: 'v1', odometerKm: 100_600, liters: 200 }),
      fuel({ vehicleId: 'v1', odometerKm: 100_000, liters: 150 }),
    ])
    expect(result.get('v1')?.kmPerLiter).toBe(3)
  })

  it('ignora abastecimento sem tanque cheio', () => {
    const result = calculateFuelEfficiency([
      fuel({ vehicleId: 'v1', odometerKm: 100_000, liters: 150 }),
      fuel({ vehicleId: 'v1', odometerKm: 100_300, liters: 90, fullTank: false }),
      fuel({ vehicleId: 'v1', odometerKm: 100_600, liters: 110 }),
    ])
    // So os dois cheios entram: 600 km / 110 L
    expect(result.get('v1')?.distanceKm).toBe(600)
    expect(result.get('v1')?.liters).toBe(110)
  })

  it('ignora abastecimento sem odometro', () => {
    const result = calculateFuelEfficiency([
      fuel({ vehicleId: 'v1', odometerKm: 100_000, liters: 150 }),
      fuel({ vehicleId: 'v1', liters: 180 }),
      fuel({ vehicleId: 'v1', odometerKm: 100_600, liters: 200 }),
    ])
    expect(result.get('v1')?.measurements).toBe(1)
    expect(result.get('v1')?.liters).toBe(200)
  })

  it('ignora odometro que anda para tras em vez de gerar consumo negativo', () => {
    const result = calculateFuelEfficiency([
      fuel({ vehicleId: 'v1', odometerKm: 100_000, liters: 150 }),
      // Digitacao errada: 10.600 em vez de 100.600. Ordenado, vira o primeiro,
      // e o trecho seguinte tem delta gigante — mas nenhum delta negativo entra.
      fuel({ vehicleId: 'v1', odometerKm: 100_000, liters: 200 }),
      fuel({ vehicleId: 'v1', odometerKm: 100_600, liters: 200 }),
    ])
    expect(result.get('v1')!.kmPerLiter!).toBeGreaterThan(0)
    expect(result.get('v1')?.distanceKm).toBe(600)
  })

  it('um unico abastecimento nao mede nada', () => {
    const result = calculateFuelEfficiency([
      fuel({ vehicleId: 'v1', odometerKm: 100_000, liters: 150 }),
    ])
    expect(result.get('v1')?.kmPerLiter).toBeNull()
    expect(result.get('v1')?.measurements).toBe(0)
  })

  it('separa por veiculo', () => {
    const result = calculateFuelEfficiency([
      fuel({ vehicleId: 'v1', odometerKm: 100_000, liters: 100 }),
      fuel({ vehicleId: 'v1', odometerKm: 100_600, liters: 200 }),
      fuel({ vehicleId: 'v2', odometerKm: 500_000, liters: 100 }),
      fuel({ vehicleId: 'v2', odometerKm: 500_500, liters: 250 }),
    ])
    expect(result.get('v1')?.kmPerLiter).toBe(3)
    expect(result.get('v2')?.kmPerLiter).toBe(2)
  })
})

describe('consumo por abastecimento (km/l)', () => {
  it('usa os litros do abastecimento, nao soma com o anterior', () => {
    const a = fuel({ vehicleId: 'v1', odometerKm: 100_000, liters: 150 })
    const b = fuel({ vehicleId: 'v1', odometerKm: 100_600, liters: 200 })
    const result = calculateFuelSegments([a, b])
    expect(result.get(b.id)).toEqual({ fuelLogId: b.id, distanceKm: 600, kmPerLiter: 3 })
  })

  it('encadeia varios trechos, um por abastecimento', () => {
    const a = fuel({ vehicleId: 'v1', odometerKm: 100_000, liters: 100 })
    const b = fuel({ vehicleId: 'v1', odometerKm: 100_500, liters: 250 })
    const c = fuel({ vehicleId: 'v1', odometerKm: 101_100, liters: 200 })
    const result = calculateFuelSegments([a, b, c])
    expect(result.get(b.id)?.kmPerLiter).toBe(2)
    expect(result.get(c.id)?.kmPerLiter).toBe(3)
  })

  it('primeiro abastecimento do periodo fica sem par anterior', () => {
    const a = fuel({ vehicleId: 'v1', odometerKm: 100_000, liters: 150 })
    const result = calculateFuelSegments([a])
    expect(result.has(a.id)).toBe(false)
  })

  it('ignora abastecimento sem tanque cheio — trecho pula direto para o proximo cheio', () => {
    const a = fuel({ vehicleId: 'v1', odometerKm: 100_000, liters: 150 })
    const partial = fuel({ vehicleId: 'v1', odometerKm: 100_300, liters: 90, fullTank: false })
    const b = fuel({ vehicleId: 'v1', odometerKm: 100_600, liters: 110 })
    const result = calculateFuelSegments([a, partial, b])
    // 600 km (100.000 -> 100.600), nao 300 — o parcial do meio nao quebra o trecho.
    expect(result.get(b.id)).toEqual({ fuelLogId: b.id, distanceKm: 600, kmPerLiter: 600 / 110 })
  })

  it('ordena por odometro, nao pela ordem de digitacao', () => {
    const b = fuel({ vehicleId: 'v1', odometerKm: 100_600, liters: 200 })
    const a = fuel({ vehicleId: 'v1', odometerKm: 100_000, liters: 150 })
    const result = calculateFuelSegments([b, a])
    expect(result.get(b.id)?.kmPerLiter).toBe(3)
    expect(result.has(a.id)).toBe(false)
  })

  it('ignora odometro que anda para tras em vez de gerar consumo negativo', () => {
    const a = fuel({ vehicleId: 'v1', odometerKm: 100_000, liters: 150 })
    const bugado = fuel({ vehicleId: 'v1', odometerKm: 100_000, liters: 200 })
    const b = fuel({ vehicleId: 'v1', odometerKm: 100_600, liters: 200 })
    const result = calculateFuelSegments([a, bugado, b])
    expect(result.get(b.id)?.distanceKm).toBe(600)
  })
})
