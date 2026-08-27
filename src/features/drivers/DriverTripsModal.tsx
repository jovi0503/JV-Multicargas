import { useMemo, useState } from 'react'
import { Route } from 'lucide-react'
import { Link } from 'react-router'
import { Modal } from '@/components/ui/Modal'
import { PeriodSelect } from '@/components/ui/PeriodSelect'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { useExpenses } from '@/features/expenses/useExpenses'
import { useTrips } from '@/features/trips/useTrips'
import { addDaysToKey } from '@/lib/date'
import { formatCurrency, formatDateKey, formatKm } from '@/lib/format'
import { resolvePeriod } from '@/lib/period'
import type { Driver } from '@/types'

/**
 * A despesa do motorista costuma ser lancada depois da viagem — a diaria da
 * viagem do dia 30 entra no dia 2. Buscar so o periodo exato deixaria esse
 * custo de fora e o motorista pareceria mais barato do que e. Mesma margem
 * usada na lista de viagens.
 */
const LINKED_ENTRY_MARGIN_DAYS = 20

export function DriverTripsModal({
  driver,
  onClose,
}: {
  /** null = fechado */
  driver: Driver | null
  onClose: () => void
}) {
  const [periodId, setPeriodId] = useState('month')
  const period = useMemo(() => resolvePeriod(periodId), [periodId])
  const widePeriod = useMemo(
    () => ({
      startDateKey: addDaysToKey(period.startDateKey, -LINKED_ENTRY_MARGIN_DAYS),
      endDateKey: addDaysToKey(period.endDateKey, LINKED_ENTRY_MARGIN_DAYS),
    }),
    [period]
  )

  const trips = useTrips(period)
  const expenses = useExpenses(widePeriod)

  const data = useMemo(() => {
    if (!driver) return null

    const driverExpenses = (expenses.data ?? []).filter((e) => e.driverId === driver.id)

    const costByTrip = new Map<string, number>()
    for (const expense of driverExpenses) {
      if (!expense.tripId) continue
      costByTrip.set(expense.tripId, (costByTrip.get(expense.tripId) ?? 0) + expense.amountCents)
    }

    const rows = (trips.data ?? [])
      .filter((t) => t.driverId === driver.id && t.status !== 'canceled')
      .map((trip) => ({
        trip,
        costCents: costByTrip.get(trip.id) ?? 0,
      }))
      .sort((a, b) => b.trip.startDateKey.localeCompare(a.trip.startDateKey))

    /*
     * O total soma TODAS as despesas do motorista no periodo, nao so as
     * amarradas a uma viagem. Somar apenas as da lista faria o total divergir
     * do que ele custou de verdade — e um adiantamento sem viagem sumiria da
     * conta sem deixar rastro.
     */
    const totalCents = driverExpenses.reduce((acc, e) => acc + e.amountCents, 0)
    const inTripsCents = rows.reduce((acc, r) => acc + r.costCents, 0)

    return {
      rows,
      totalCents,
      looseCents: totalCents - inTripsCents,
      distanceKm: rows.reduce((acc, r) => acc + (r.trip.distanceKm ?? 0), 0),
    }
  }, [driver, trips.data, expenses.data])

  const loading = trips.isLoading || expenses.isLoading
  const failed = trips.isError || expenses.isError

  return (
    <Modal
      open={driver !== null}
      onClose={onClose}
      title={driver?.name ?? ''}
      description="Viagens dirigidas e quanto custou no período"
      size="xl"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <PeriodSelect value={periodId} onChange={setPeriodId} />

        {data && !loading && !failed && (
          <p className="text-sm text-muted">
            <span className="font-semibold text-ink">{data.rows.length}</span>{' '}
            {data.rows.length === 1 ? 'viagem' : 'viagens'} ·{' '}
            <span className="font-semibold text-ink">{formatKm(data.distanceKm)}</span> ·{' '}
            <span className="font-semibold text-danger">
              {formatCurrency(data.totalCents)}
            </span>
          </p>
        )}
      </div>

      {failed ? (
        <ErrorState
          title="Não foi possível carregar as viagens."
          description="Os valores não são exibidos para não mostrar número errado."
          onRetry={() => {
            trips.refetch()
            expenses.refetch()
          }}
        />
      ) : loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-11 w-full" />
          ))}
        </div>
      ) : !data || data.rows.length === 0 ? (
        <EmptyState
          icon={Route}
          title="Nenhuma viagem neste período."
          description={`Nada entre ${formatDateKey(period.startDateKey)} e ${formatDateKey(period.endDateKey)}.`}
        />
      ) : (
        <>
          <ul className="divide-y divide-line">
            {data.rows.map(({ trip, costCents }) => (
              <li key={trip.id} className="flex items-center gap-4 py-2.5">
                <Link
                  to={`/viagens/${trip.id}`}
                  onClick={onClose}
                  className="min-w-0 flex-1 truncate font-medium text-ink hover:text-blue hover:underline"
                >
                  {trip.name || trip.destination || trip.routeLabel || trip.code}
                </Link>

                <span className="tabular shrink-0 text-sm text-muted">
                  {formatDateKey(trip.startDateKey)}
                </span>

                <span className="tabular w-20 shrink-0 text-right text-sm text-muted">
                  {formatKm(trip.distanceKm)}
                </span>

                <span
                  className={
                    costCents > 0
                      ? 'tabular w-28 shrink-0 text-right font-semibold text-danger'
                      : 'tabular w-28 shrink-0 text-right text-muted'
                  }
                >
                  {costCents > 0 ? formatCurrency(costCents) : '—'}
                </span>
              </li>
            ))}
          </ul>

          {/* Sem isto o total do cabeçalho não bateria com a soma da lista, e
              o usuário procuraria o erro que não existe. */}
          {data.looseCents > 0 && (
            <p className="mt-3 rounded-lg bg-background px-3 py-2 text-xs text-muted">
              Mais {formatCurrency(data.looseCents)} lançados para este motorista sem
              viagem vinculada — adiantamento ou acerto, por exemplo. Entram no total
              acima, mas não aparecem na lista.
            </p>
          )}
        </>
      )}
    </Modal>
  )
}
