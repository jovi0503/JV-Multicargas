import { useMemo } from 'react'
import {
  calculateCostDistribution,
  calculateFinancialSummary,
  percentChange,
} from '@/services/financial/financialCalculations'
import { calculateTripsProfitability } from '@/services/financial/tripCalculations'
import { previousPeriodOf, type PeriodRange } from '@/lib/period'
import { addDaysToKey, countDaysInclusive, toDateKey } from '@/lib/date'
import { useCategories } from '@/features/categories/useCategories'
import { useClients } from '@/features/clients/useClients'
import { useDrivers } from '@/features/drivers/useDrivers'
import { useExpenses } from '@/features/expenses/useExpenses'
import { useRevenues } from '@/features/revenues/useRevenues'
import { useTrips } from '@/features/trips/useTrips'
import { useVehicles } from '@/features/vehicles/useVehicles'
import { isMaintenanceDue } from '@/features/maintenance/maintenanceService'
import { useAllMaintenance } from '@/features/maintenance/useMaintenance'

/**
 * Comparacao justa com o periodo anterior.
 *
 * "Este mes" no dia 7 cobre 1 a 31, mas so existem 7 dias de dados. Comparar
 * com o mes anterior inteiro faz todo mes em curso parecer catastrofe. Entao o
 * periodo anterior e recortado no mesmo numero de dias ja decorridos: 1-7 de
 * agosto contra 1-7 de julho. Periodo inteiramente no passado nao sofre corte.
 */
function comparisonRange(period: PeriodRange) {
  const today = toDateKey(new Date())
  const effectiveEnd = period.endDateKey > today ? today : period.endDateKey
  const elapsedDays = countDaysInclusive(period.startDateKey, effectiveEnd)
  const isPartial = effectiveEnd < period.endDateKey

  const full = previousPeriodOf(period)
  const candidateEnd = addDaysToKey(full.startDateKey, elapsedDays - 1)

  return {
    startDateKey: full.startDateKey,
    endDateKey: candidateEnd < full.endDateKey ? candidateEnd : full.endDateKey,
    label: isPartial
      ? `vs mesmos ${elapsedDays} dias do período anterior`
      : 'vs período anterior',
  }
}

/**
 * Fonte de dados do painel — agora lendo do Firestore (§47).
 *
 * Uma unica janela de consulta cobre o periodo atual E o anterior: buscar duas
 * vezes dobraria as leituras para depois somar em memoria do mesmo jeito. O
 * recorte por periodo acontece dentro de `calculateFinancialSummary`, que ja
 * filtra por data e por veiculo.
 */
export function useDashboardData(period: PeriodRange, vehicleId?: string) {
  const comparison = useMemo(() => comparisonRange(period), [period])

  const window = useMemo(
    () => ({
      startDateKey: comparison.startDateKey,
      endDateKey: period.endDateKey,
    }),
    [comparison.startDateKey, period.endDateKey]
  )

  const revenues = useRevenues(window)
  const expenses = useExpenses(window)
  const trips = useTrips(window)
  const categories = useCategories()
  const vehicles = useVehicles()
  const drivers = useDrivers()
  const clients = useClients()
  const maintenance = useAllMaintenance()

  const isLoading =
    revenues.isLoading || expenses.isLoading || trips.isLoading || categories.isLoading

  // §71 — se qualquer consulta de dinheiro falhar, a tela nao mostra numero.
  // Zero plausivel e pior que erro: o usuario acredita nele.
  const isError = revenues.isError || expenses.isError || trips.isError || categories.isError

  const refetch = () => {
    revenues.refetch()
    expenses.refetch()
    trips.refetch()
    categories.refetch()
  }

  const derived = useMemo(() => {
    const source = {
      revenues: revenues.data ?? [],
      expenses: expenses.data ?? [],
      categories: categories.data ?? [],
      trips: trips.data ?? [],
    }

    const summary = calculateFinancialSummary({
      ...source,
      period: { ...period, vehicleId },
    })

    const previous = calculateFinancialSummary({
      ...source,
      period: {
        startDateKey: comparison.startDateKey,
        endDateKey: comparison.endDateKey,
        vehicleId,
      },
    })

    const deltas = {
      profit: percentChange(summary.profitCents, previous.profitCents),
      revenue: percentChange(summary.revenueCents, previous.revenueCents),
      expenses: percentChange(summary.totalExpensesCents, previous.totalExpensesCents),
      km: percentChange(summary.totalKm, previous.totalKm),
      profitPerKm: percentChange(
        summary.profitPerKmCents ?? 0,
        previous.profitPerKmCents ?? 0
      ),
    }

    const costDistribution = calculateCostDistribution({
      period: { ...period, vehicleId },
      expenses: source.expenses,
      categories: source.categories,
    })

    const tripsInPeriod = source.trips
      .filter(
        (t) =>
          t.startDateKey >= period.startDateKey &&
          t.startDateKey <= period.endDateKey &&
          (!vehicleId || t.vehicleId === vehicleId)
      )
      .sort((a, b) => b.startDateKey.localeCompare(a.startDateKey))

    const profitability = calculateTripsProfitability(
      tripsInPeriod,
      source.revenues,
      source.expenses
    )

    const vehicleName = new Map((vehicles.data ?? []).map((v) => [v.id, v.name]))
    const driverName = new Map((drivers.data ?? []).map((d) => [d.id, d.name]))
    const clientName = new Map((clients.data ?? []).map((c) => [c.id, c.name]))

    const recentTrips = tripsInPeriod.slice(0, 8).map((trip) => ({
      trip,
      vehicleName: trip.vehicleId ? vehicleName.get(trip.vehicleId) : undefined,
      driverName: trip.driverId ? driverName.get(trip.driverId) : undefined,
      clientName: trip.clientId ? clientName.get(trip.clientId) : undefined,
      result: profitability.get(trip.id),
    }))

    /*
     * §19 — a revisao vence pelo que chegar primeiro: data ou odometro. Sao
     * dois criterios independentes e ignorar um deles deixa passar a revisao
     * de quem roda muito em pouco tempo.
     */
    const todayKey = toDateKey(new Date())
    const vehicleById = new Map((vehicles.data ?? []).map((v) => [v.id, v]))
    const upcomingMaintenance = (maintenance.data ?? [])
      .filter((record) => record.nextDueDateKey || record.nextDueOdometerKm !== undefined)
      .map((record) => ({
        record,
        vehicleName: vehicleById.get(record.vehicleId)?.name ?? 'Veículo',
        overdue: isMaintenanceDue(
          record,
          todayKey,
          vehicleById.get(record.vehicleId)?.currentOdometerKm
        ),
      }))
      // Vencidas primeiro: e o que precisa de acao hoje.
      .sort((a, b) => Number(b.overdue) - Number(a.overdue))
      .slice(0, 5)

    const operational = {
      completedTrips: tripsInPeriod.filter((t) => t.status === 'completed').length,
      inProgressTrips: tripsInPeriod.filter((t) => t.status === 'in_progress').length,
      activeVehicles: (vehicles.data ?? []).filter((v) => v.active).length,
    }

    return {
      summary,
      previous,
      deltas,
      comparisonLabel: comparison.label,
      costDistribution,
      recentTrips,
      upcomingMaintenance,
      operational,
      isEmpty:
        summary.revenueCents === 0 &&
        summary.totalExpensesCents === 0 &&
        tripsInPeriod.length === 0,
    }
  }, [
    revenues.data,
    expenses.data,
    trips.data,
    categories.data,
    vehicles.data,
    drivers.data,
    clients.data,
    maintenance.data,
    period,
    vehicleId,
    comparison,
  ])

  return {
    ...derived,
    vehicles: vehicles.data ?? [],
    isLoading,
    isError,
    refetch,
  }
}
