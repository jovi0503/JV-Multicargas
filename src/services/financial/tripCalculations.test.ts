import { describe, expect, it } from 'vitest'
import { isProvisional, maintenanceReserveCents } from './tripCalculations'

describe('maintenanceReserveCents — reserva por km', () => {
  it('multiplica a taxa pela distância', () => {
    // O exemplo do cliente: 140 km a R$ 0,80 = R$ 112,00.
    expect(
      maintenanceReserveCents({ distanceKm: 140, maintenanceReservePerKmCents: 80 })
    ).toBe(11_200)
  })

  it('arredonda para centavo inteiro', () => {
    // 137 km x R$ 0,83 = R$ 113,71
    expect(
      maintenanceReserveCents({ distanceKm: 137, maintenanceReservePerKmCents: 83 })
    ).toBe(11_371)
  })

  it('aceita quilometragem fracionada', () => {
    expect(
      maintenanceReserveCents({ distanceKm: 140.5, maintenanceReservePerKmCents: 80 })
    ).toBe(11_240)
  })

  it('sem taxa não há reserva', () => {
    expect(maintenanceReserveCents({ distanceKm: 140 })).toBeNull()
    expect(
      maintenanceReserveCents({ distanceKm: 140, maintenanceReservePerKmCents: 0 })
    ).toBeNull()
  })

  it('sem quilometragem não há reserva', () => {
    // Viagem de indisponibilidade ou coleta sem km: nada a reservar, e o
    // traço na tela é melhor que R$ 0,00, que pareceria conta feita.
    expect(maintenanceReserveCents({ maintenanceReservePerKmCents: 80 })).toBeNull()
    expect(
      maintenanceReserveCents({ distanceKm: 0, maintenanceReservePerKmCents: 80 })
    ).toBeNull()
  })

  it('valor negativo não vira reserva', () => {
    expect(
      maintenanceReserveCents({ distanceKm: 140, maintenanceReservePerKmCents: -80 })
    ).toBeNull()
  })

  it('taxa alta em viagem longa continua exata', () => {
    // 3.200 km x R$ 1,50 = R$ 4.800,00 — sem erro de ponto flutuante,
    // porque a conta é feita em centavos inteiros (§46).
    expect(
      maintenanceReserveCents({ distanceKm: 3200, maintenanceReservePerKmCents: 150 })
    ).toBe(480_000)
  })
})

describe('isProvisional — resultado que ainda vai mudar', () => {
  it('viagem em andamento é parcial', () => {
    expect(isProvisional({ status: 'in_progress' })).toBe(true)
  })

  it('viagem planejada é parcial', () => {
    expect(isProvisional({ status: 'planned' })).toBe(true)
  })

  it('viagem concluída é o número final', () => {
    expect(isProvisional({ status: 'completed' })).toBe(false)
  })

  it('cancelada não é parcial — ela é excluída dos cálculos', () => {
    expect(isProvisional({ status: 'canceled' })).toBe(false)
  })

  it('folga não é parcial — não há resultado a fechar', () => {
    expect(isProvisional({ status: 'day_off' })).toBe(false)
  })
})
