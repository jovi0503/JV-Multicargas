import { useMemo } from 'react'
import { calculateFuelEfficiency } from '@/services/financial/reportCalculations'
import { pricePerLiterCents } from '@/features/fuel/fuelService'
import { useFuelLogs } from '@/features/fuel/useFuelLogs'
import { useVehicles } from '@/features/vehicles/useVehicles'
import { resolvePeriod } from '@/lib/period'

/**
 * Consumo e preco do diesel puxados do historico real.
 *
 * A calculadora so vale se os numeros forem os do caminhao, nao chutes: um
 * consumo otimista de 3 km/l onde o caminhao faz 2,4 esconde R$ 500 de diesel
 * numa viagem de 800 km. Por isso o padrao vem medido, e o campo continua
 * editavel para simular.
 */
export function useFreightDefaults() {
  const period = useMemo(() => resolvePeriod('last-6'), [])
  const fuelLogs = useFuelLogs(period)
  const vehicles = useVehicles()

  return useMemo(() => {
    const logs = fuelLogs.data ?? []
    const efficiency = calculateFuelEfficiency(logs)

    // Preco mais recente pela data; e o que o posto esta cobrando agora.
    const latest = [...logs].sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0]
    const lastDieselPrice = latest ? pricePerLiterCents(latest) : null

    const fleetDistance = [...efficiency.values()].reduce((a, e) => a + e.distanceKm, 0)
    const fleetLiters = [...efficiency.values()].reduce((a, e) => a + e.liters, 0)

    return {
      vehicles: vehicles.data ?? [],
      efficiency,
      fleetKmPerLiter: fleetLiters > 0 ? fleetDistance / fleetLiters : null,
      lastDieselPriceCents: lastDieselPrice === null ? null : Math.round(lastDieselPrice),
      lastDieselDateKey: latest?.dateKey,
      loading: fuelLogs.isLoading,
    }
  }, [fuelLogs.data, fuelLogs.isLoading, vehicles.data])
}
