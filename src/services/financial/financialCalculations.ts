/**
 * Camada de calculo financeiro — §26 a §29.
 *
 * Funcoes puras. Nenhum import de React, Firebase ou UI. Toda formula da
 * planilha vive aqui e em lugar nenhum mais (§87): se um componente precisar
 * de "lucro por km", ele chama isto — nao divide na mao.
 *
 * Unidade monetaria: centavos inteiros, ponta a ponta (§46).
 */
import type {
  Expense,
  ExpenseCategory,
  ExpenseCategoryKind,
  PeriodFilter,
  Revenue,
  Trip,
} from '@/types'
import { countDaysInclusive, isWithinPeriod, toDateKey, fromDateKey } from '@/lib/date'

/** §27 — divisor invalido devolve null, e a UI mostra "—". */
export function safeDivide(value: number, divisor: number): number | null {
  if (!divisor || divisor <= 0) return null
  return value / divisor
}

export type FinancialSummary = {
  revenueCents: number
  operationalCostsCents: number
  fixedCostsCents: number
  extraExpensesCents: number
  totalExpensesCents: number
  profitCents: number
  /** null quando receita == 0 (§26) */
  profitMarginPct: number | null

  totalKm: number
  workedHours: number
  workedDays: number
  calendarDays: number
  tripCount: number

  revenuePerKmCents: number | null
  expensePerKmCents: number | null
  profitPerKmCents: number | null

  revenuePerHourCents: number | null
  expensePerHourCents: number | null
  profitPerHourCents: number | null

  /** Metrica principal por dia (§29) */
  revenuePerWorkedDayCents: number | null
  expensePerWorkedDayCents: number | null
  profitPerWorkedDayCents: number | null

  /** Secundaria: mantida so para comparar com a planilha antiga (§29) */
  revenuePerCalendarDayCents: number | null
  expensePerCalendarDayCents: number | null
  profitPerCalendarDayCents: number | null
}

export type FinancialInput = {
  period: PeriodFilter
  revenues: Revenue[]
  expenses: Expense[]
  categories: Pick<ExpenseCategory, 'id' | 'kind'>[]
  trips: Trip[]
}

const sum = (values: number[]) => values.reduce((acc, n) => acc + n, 0)

/**
 * Categoria desconhecida cai em `extra` em vez de ser ignorada: um gasto sem
 * categoria valida ainda e dinheiro que saiu, e sumir com ele falsearia o lucro.
 */
function kindOf(
  categoryId: string,
  byId: Map<string, ExpenseCategoryKind>
): ExpenseCategoryKind {
  return byId.get(categoryId) ?? 'extra'
}

/**
 * A viagem conta como viagem de verdade?
 *
 * Cancelada nao aconteceu. Folga aconteceu, mas nao e trabalho: se entrasse,
 * inflaria a contagem de viagens e de dias trabalhados (§29) e viraria uma
 * "viagem" de prejuizo derrubando a media e os rankings. O gasto da folga nao
 * some — despesa nao depende do status da viagem e segue no periodo.
 */
export function isRealTrip(trip: Pick<Trip, 'status'>): boolean {
  return trip.status !== 'canceled' && trip.status !== 'day_off'
}

/**
 * Viagem e atribuida ao periodo pela data de INICIO. Uma viagem que comeca
 * em 30/07 e termina em 02/08 conta inteira em julho — km, horas e receita
 * juntos. Ratear por dia partiria a rentabilidade da viagem em dois meses.
 */
function selectData({ period, revenues, expenses, trips }: FinancialInput) {
  const { startDateKey: from, endDateKey: to, vehicleId, driverId } = period

  const matchesVehicle = (id?: string) => !vehicleId || id === vehicleId
  const matchesDriver = (id?: string) => !driverId || id === driverId

  return {
    revenues: revenues.filter(
      (r) =>
        r.status !== 'canceled' &&
        isWithinPeriod(r.dateKey, from, to) &&
        matchesVehicle(r.vehicleId)
    ),
    expenses: expenses.filter(
      (e) =>
        isWithinPeriod(e.dateKey, from, to) &&
        matchesVehicle(e.vehicleId) &&
        matchesDriver(e.driverId)
    ),
    trips: trips.filter(
      (t) =>
        isRealTrip(t) &&
        isWithinPeriod(t.startDateKey, from, to) &&
        matchesVehicle(t.vehicleId) &&
        matchesDriver(t.driverId)
    ),
  }
}

/**
 * §29 — dias efetivamente trabalhados, nao dias corridos do mes.
 * Conta como trabalhado o dia que tem viagem (todo o intervalo dela) ou
 * receita. Km e horas entram junto porque moram na viagem.
 */
function countWorkedDays(
  trips: Trip[],
  revenues: Revenue[],
  period: PeriodFilter
): number {
  const days = new Set<string>()

  for (const revenue of revenues) days.add(revenue.dateKey)

  for (const trip of trips) {
    const last = trip.endDateKey ?? trip.startDateKey
    // Limita ao periodo: uma viagem longa nao pode inflar a contagem do mes.
    const from = trip.startDateKey
    const to = last < period.endDateKey ? last : period.endDateKey
    if (to < from) {
      days.add(from)
      continue
    }
    const cursor = fromDateKey(from)
    const end = fromDateKey(to)
    while (cursor <= end) {
      const key = toDateKey(cursor)
      if (isWithinPeriod(key, period.startDateKey, period.endDateKey)) days.add(key)
      cursor.setDate(cursor.getDate() + 1)
    }
  }

  return days.size
}

export function calculateFinancialSummary(input: FinancialInput): FinancialSummary {
  const data = selectData(input)
  const kindById = new Map(input.categories.map((c) => [c.id, c.kind]))

  const revenueCents = sum(data.revenues.map((r) => r.amountCents))

  const byKind = (kind: ExpenseCategoryKind) =>
    sum(
      data.expenses
        .filter((e) => kindOf(e.categoryId, kindById) === kind)
        .map((e) => e.amountCents)
    )

  const operationalCostsCents = byKind('operational')
  const fixedCostsCents = byKind('fixed')
  const extraExpensesCents = byKind('extra')

  const totalExpensesCents =
    operationalCostsCents + fixedCostsCents + extraExpensesCents
  const profitCents = revenueCents - totalExpensesCents

  const totalKm = sum(data.trips.map((t) => t.distanceKm ?? 0))
  const workedHours = sum(data.trips.map((t) => t.workedHours ?? 0))
  const workedDays = countWorkedDays(data.trips, data.revenues, input.period)
  const calendarDays = countDaysInclusive(
    input.period.startDateKey,
    input.period.endDateKey
  )

  const marginRatio = safeDivide(profitCents, revenueCents)

  return {
    revenueCents,
    operationalCostsCents,
    fixedCostsCents,
    extraExpensesCents,
    totalExpensesCents,
    profitCents,
    profitMarginPct: marginRatio === null ? null : marginRatio * 100,

    totalKm,
    workedHours,
    workedDays,
    calendarDays,
    tripCount: data.trips.length,

    revenuePerKmCents: safeDivide(revenueCents, totalKm),
    expensePerKmCents: safeDivide(totalExpensesCents, totalKm),
    profitPerKmCents: safeDivide(profitCents, totalKm),

    revenuePerHourCents: safeDivide(revenueCents, workedHours),
    expensePerHourCents: safeDivide(totalExpensesCents, workedHours),
    profitPerHourCents: safeDivide(profitCents, workedHours),

    revenuePerWorkedDayCents: safeDivide(revenueCents, workedDays),
    expensePerWorkedDayCents: safeDivide(totalExpensesCents, workedDays),
    profitPerWorkedDayCents: safeDivide(profitCents, workedDays),

    revenuePerCalendarDayCents: safeDivide(revenueCents, calendarDays),
    expensePerCalendarDayCents: safeDivide(totalExpensesCents, calendarDays),
    profitPerCalendarDayCents: safeDivide(profitCents, calendarDays),
  }
}

// —— Distribuicao de custos (§9) ————————————————————————————

export type CostSlice = {
  categoryId: string
  name: string
  color?: string
  kind: ExpenseCategoryKind
  totalCents: number
  /** null quando nao houve gasto no periodo */
  percent: number | null
}

export function calculateCostDistribution(input: {
  period: PeriodFilter
  expenses: Expense[]
  categories: ExpenseCategory[]
}): CostSlice[] {
  const expenses = input.expenses.filter(
    (e) =>
      isWithinPeriod(e.dateKey, input.period.startDateKey, input.period.endDateKey) &&
      (!input.period.vehicleId || e.vehicleId === input.period.vehicleId) &&
      (!input.period.driverId || e.driverId === input.period.driverId)
  )

  const total = sum(expenses.map((e) => e.amountCents))
  const totals = new Map<string, number>()
  for (const expense of expenses) {
    totals.set(
      expense.categoryId,
      (totals.get(expense.categoryId) ?? 0) + expense.amountCents
    )
  }

  return [...totals.entries()]
    .map(([categoryId, totalCents]) => {
      const category = input.categories.find((c) => c.id === categoryId)
      const ratio = safeDivide(totalCents, total)
      return {
        categoryId,
        name: category?.name ?? 'Sem categoria',
        color: category?.color,
        kind: category?.kind ?? ('extra' as ExpenseCategoryKind),
        totalCents,
        percent: ratio === null ? null : ratio * 100,
      }
    })
    .sort((a, b) => b.totalCents - a.totalCents)
}

/** Variacao percentual vs periodo anterior. null quando a base e zero. */
export function percentChange(current: number, previous: number): number | null {
  const ratio = safeDivide(current - previous, Math.abs(previous))
  return ratio === null ? null : ratio * 100
}
