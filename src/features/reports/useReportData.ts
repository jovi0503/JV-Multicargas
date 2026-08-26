import { useMemo } from 'react'
import {
  calculateCostDistribution,
  calculateFinancialSummary,
} from '@/services/financial/financialCalculations'
import {
  averageProfitPerTrip,
  calculateDestinationProfitability,
  calculateFuelEfficiency,
  calculateVehicleProfitability,
  rankTripsByProfit,
} from '@/services/financial/reportCalculations'
import { previousPeriodOf, type PeriodRange } from '@/lib/period'
import { addDaysToKey } from '@/lib/date'
import { useCategories } from '@/features/categories/useCategories'
import { useExpenses } from '@/features/expenses/useExpenses'
import { useFuelLogs } from '@/features/fuel/useFuelLogs'
import { useRevenues } from '@/features/revenues/useRevenues'
import { useTrips } from '@/features/trips/useTrips'
import { useVehicles } from '@/features/vehicles/useVehicles'

/** Mesma margem da listagem de viagens: custo lancado depois do fim da viagem. */
const LINKED_ENTRY_MARGIN_DAYS = 20

export function useReportData(period: PeriodRange, vehicleId?: string) {
  const previous = useMemo(() => previousPeriodOf(period), [period])

  // Uma janela cobre o periodo, o anterior e a folga para lancamento atrasado.
  const window = useMemo(
    () => ({
      startDateKey: previous.startDateKey,
      endDateKey: addDaysToKey(period.endDateKey, LINKED_ENTRY_MARGIN_DAYS),
    }),
    [previous.startDateKey, period.endDateKey]
  )

  const revenues = useRevenues(window)
  const expenses = useExpenses(window)
  const trips = useTrips(window)
  const fuelLogs = useFuelLogs(period)
  const categories = useCategories()
  const vehicles = useVehicles()

  const isLoading =
    revenues.isLoading || expenses.isLoading || trips.isLoading || categories.isLoading
  const isError =
    revenues.isError || expenses.isError || trips.isError || categories.isError

  const refetch = () => {
    revenues.refetch()
    expenses.refetch()
    trips.refetch()
    fuelLogs.refetch()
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

    const previousSummary = calculateFinancialSummary({
      ...source,
      period: { ...previous, vehicleId },
    })

    const tripsInPeriod = source.trips.filter(
      (t) =>
        t.startDateKey >= period.startDateKey &&
        t.startDateKey <= period.endDateKey &&
        (!vehicleId || t.vehicleId === vehicleId)
    )

    const ranked = rankTripsByProfit(tripsInPeriod, source.revenues, source.expenses)

    const efficiency = calculateFuelEfficiency(
      (fuelLogs.data ?? []).filter((log) => !vehicleId || log.vehicleId === vehicleId)
    )

    // Consumo da frota inteira: soma km e litros antes de dividir. Media das
    // medias daria peso igual a um caminhao que rodou 500 km e a outro que
    // rodou 8.000.
    const fleetDistance = [...efficiency.values()].reduce((a, e) => a + e.distanceKm, 0)
    const fleetLiters = [...efficiency.values()].reduce((a, e) => a + e.liters, 0)

    return {
      summary,
      previousSummary,
      costDistribution: calculateCostDistribution({
        period: { ...period, vehicleId },
        expenses: source.expenses,
        categories: source.categories,
      }),
      ranked,
      bestTrips: ranked.slice(0, 5),
      worstTrips: [...ranked].reverse().slice(0, 5),
      averageProfitPerTrip: averageProfitPerTrip(ranked),
      destinations: calculateDestinationProfitability(ranked),
      byVehicle: calculateVehicleProfitability(ranked, vehicles.data ?? []),
      efficiency,
      fleetKmPerLiter: fleetLiters > 0 ? fleetDistance / fleetLiters : null,
      fleetLiters,
    }
  }, [
    revenues.data,
    expenses.data,
    trips.data,
    categories.data,
    vehicles.data,
    fuelLogs.data,
    period,
    previous,
    vehicleId,
  ])

  return { ...derived, vehicles: vehicles.data ?? [], isLoading, isError, refetch }
}
