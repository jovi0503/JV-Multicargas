import { describe, expect, it } from 'vitest'
import { calculateFreight, minimumFreightForMargin, type FreightInput } from './freightCalculations'
import { formatCurrency, formatPercent } from '@/lib/format'

const money = (cents: number | null) => formatCurrency(cents).replace(/\s/g, ' ')

const base: FreightInput = {
  distanceKm: 0,
  freightAmountCents: 0,
  kmPerLiter: 0,
  dieselPricePerLiterCents: 0,
  tollCents: 0,
  driverCents: 0,
  mealsCents: 0,
  parkingCents: 0,
  lodgingCents: 0,
  otherCents: 0,
}

describe('§25 — calculadora de frete', () => {
  // 800 km, 2,5 km/L => 320 L. A R$ 6,20/L => R$ 1.984,00 de diesel.
  const viagem = calculateFreight({
    ...base,
    distanceKm: 800,
    freightAmountCents: 520_000,
    kmPerLiter: 2.5,
    dieselPricePerLiterCents: 620,
    tollCents: 68_000,
    driverCents: 60_000,
    mealsCents: 12_000,
    parkingCents: 4_000,
    lodgingCents: 15_000,
    otherCents: 0,
  })

  it('estima litros a partir da distancia e do consumo', () => {
    expect(viagem.liters).toBe(320)
  })

  it('estima o diesel', () => {
    expect(money(viagem.dieselCents)).toBe('R$ 1.984,00')
  })

  it('soma os demais custos', () => {
    expect(money(viagem.otherCostsCents)).toBe('R$ 1.590,00')
  })

  it('soma o custo total', () => {
    expect(money(viagem.totalCostCents)).toBe('R$ 3.574,00')
  })

  it('calcula o lucro estimado', () => {
    expect(money(viagem.profitCents)).toBe('R$ 1.626,00')
  })

  it('calcula lucro por km e margem', () => {
    expect(money(viagem.profitPerKmCents)).toBe('R$ 2,03')
    expect(formatPercent(viagem.marginPct)).toBe('31,3%')
  })

  it('o ponto de equilibrio e o custo total', () => {
    expect(viagem.breakEvenCents).toBe(viagem.totalCostCents)
  })
})

describe('bordas que nao podem virar lucro falso', () => {
  it('consumo zerado nao vira diesel infinito', () => {
    // Sem consumo informado o diesel some da conta. O risco e a viagem
    // parecer lucrativa por falta de dado — por isso litros vem null e a
    // tela avisa em vez de exibir um lucro que nao existe.
    const result = calculateFreight({
      ...base,
      distanceKm: 800,
      freightAmountCents: 520_000,
      kmPerLiter: 0,
      dieselPricePerLiterCents: 620,
    })
    expect(result.liters).toBeNull()
    expect(result.dieselCents).toBe(0)
    expect(Number.isFinite(result.profitCents)).toBe(true)
  })

  it('distancia zero nao gera divisao por zero', () => {
    const result = calculateFreight({
      ...base,
      freightAmountCents: 100_000,
      kmPerLiter: 2.5,
    })
    expect(result.profitPerKmCents).toBeNull()
    expect(result.costPerKmCents).toBeNull()
    expect(money(result.profitPerKmCents)).toBe('—')
  })

  it('frete zero devolve margem null, nao NaN', () => {
    const result = calculateFreight({
      ...base,
      distanceKm: 500,
      kmPerLiter: 2.5,
      dieselPricePerLiterCents: 620,
    })
    expect(result.marginPct).toBeNull()
    expect(formatPercent(result.marginPct)).toBe('—')
  })

  it('frete abaixo do custo devolve prejuizo, nao zero', () => {
    const result = calculateFreight({
      ...base,
      distanceKm: 800,
      freightAmountCents: 200_000,
      kmPerLiter: 2.5,
      dieselPricePerLiterCents: 620,
      tollCents: 68_000,
    })
    expect(result.profitCents).toBe(200_000 - 198_400 - 68_000)
    expect(result.profitCents).toBeLessThan(0)
    expect(result.marginPct).toBeLessThan(0)
  })
})

describe('quanto preciso cobrar (§2, pergunta 10)', () => {
  it('margem sobre a receita, nao sobre o custo', () => {
    // Custo R$ 1.000 com margem alvo de 20%:
    // certo   -> 1000 / 0,8 = R$ 1.250 (lucro 250, margem 20%)
    // errado  -> 1000 * 1,2 = R$ 1.200 (lucro 200, margem 16,7%)
    const minimo = minimumFreightForMargin(100_000, 20)!
    expect(money(minimo)).toBe('R$ 1.250,00')

    const conferencia = calculateFreight({
      ...base,
      distanceKm: 100,
      freightAmountCents: minimo,
      otherCents: 100_000,
    })
    expect(formatPercent(conferencia.marginPct)).toBe('20,0%')
  })

  it('margem zero devolve o proprio custo', () => {
    expect(minimumFreightForMargin(100_000, 0)).toBe(100_000)
  })

  it('margem negativa nao cobra menos que o custo', () => {
    expect(minimumFreightForMargin(100_000, -10)).toBe(100_000)
  })

  it('margem de 100% ou mais nao tem solucao', () => {
    expect(minimumFreightForMargin(100_000, 100)).toBeNull()
    expect(minimumFreightForMargin(100_000, 150)).toBeNull()
  })

  it('bate com a margem alvo em varios valores', () => {
    for (const alvo of [10, 15, 25, 30, 40]) {
      const minimo = minimumFreightForMargin(357_400, alvo)!
      const result = calculateFreight({
        ...base,
        distanceKm: 800,
        freightAmountCents: minimo,
        otherCents: 357_400,
      })
      expect(result.marginPct).toBeCloseTo(alvo, 1)
    }
  })
})
