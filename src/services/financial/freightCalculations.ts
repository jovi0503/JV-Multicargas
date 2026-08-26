/**
 * Calculadora de frete — §25.
 *
 * A unica conta do sistema que olha para frente: todas as outras somam o que
 * ja aconteceu. Responde a pergunta 10 do §2 — "quanto preciso cobrar para a
 * viagem valer a pena?".
 *
 * Tudo em centavos inteiros, como o resto (§46). Litros e km/l sao decimais
 * porque sao medidas fisicas, nao dinheiro.
 */
import { safeDivide } from './financialCalculations'

export type FreightInput = {
  distanceKm: number
  freightAmountCents: number
  /** Consumo medio do caminhao. Vem do historico quando existe (§24). */
  kmPerLiter: number
  dieselPricePerLiterCents: number
  tollCents: number
  driverCents: number
  mealsCents: number
  parkingCents: number
  lodgingCents: number
  otherCents: number
}

export type FreightEstimate = {
  /** null quando o consumo informado nao permite dividir */
  liters: number | null
  dieselCents: number
  otherCostsCents: number
  totalCostCents: number
  profitCents: number
  marginPct: number | null
  profitPerKmCents: number | null
  costPerKmCents: number | null
  revenuePerKmCents: number | null
  /** Frete que zera o resultado: abaixo disto a viagem da prejuizo. */
  breakEvenCents: number
}

export function calculateFreight(input: FreightInput): FreightEstimate {
  /*
   * Litros vem da distancia dividida pelo consumo. Com consumo zerado ou
   * vazio o diesel entra como zero em vez de Infinity — a viagem apareceria
   * lucrativa por falta de dado, que e o pior erro possivel aqui.
   */
  const liters = safeDivide(input.distanceKm, input.kmPerLiter)
  const dieselCents =
    liters === null ? 0 : Math.round(liters * input.dieselPricePerLiterCents)

  const otherCostsCents =
    input.tollCents +
    input.driverCents +
    input.mealsCents +
    input.parkingCents +
    input.lodgingCents +
    input.otherCents

  const totalCostCents = dieselCents + otherCostsCents
  const profitCents = input.freightAmountCents - totalCostCents
  const margin = safeDivide(profitCents, input.freightAmountCents)

  return {
    liters,
    dieselCents,
    otherCostsCents,
    totalCostCents,
    profitCents,
    marginPct: margin === null ? null : margin * 100,
    profitPerKmCents: safeDivide(profitCents, input.distanceKm),
    costPerKmCents: safeDivide(totalCostCents, input.distanceKm),
    revenuePerKmCents: safeDivide(input.freightAmountCents, input.distanceKm),
    breakEvenCents: totalCostCents,
  }
}

/**
 * Quanto cobrar para fechar na margem desejada.
 *
 *   frete = custo / (1 - margem)
 *
 * Nao e `custo * (1 + margem)`: essa formula da o lucro sobre o CUSTO, e a
 * margem do sistema inteiro (§26) e sobre a RECEITA. Cobrar custo + 20% num
 * frete de R$ 1.000 de custo daria R$ 1.200 com margem de 16,7%, nao 20%.
 *
 * Margem de 100% ou mais nao tem solucao — nenhum preco finito deixa o custo
 * valer zero por cento do frete.
 */
export function minimumFreightForMargin(
  totalCostCents: number,
  targetMarginPct: number
): number | null {
  if (targetMarginPct >= 100) return null
  if (targetMarginPct <= 0) return totalCostCents
  return Math.round(totalCostCents / (1 - targetMarginPct / 100))
}
