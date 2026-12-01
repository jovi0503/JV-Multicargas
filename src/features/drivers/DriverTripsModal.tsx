import { useMemo, useState } from 'react'
import { FileDown, Route } from 'lucide-react'
import { Link } from 'react-router'
import { Modal } from '@/components/ui/Modal'
import { PeriodSelect } from '@/components/ui/PeriodSelect'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { useExpenses } from '@/features/expenses/useExpenses'
import { useTrips } from '@/features/trips/useTrips'
import { addDaysToKey, toDateKey } from '@/lib/date'
import { formatCurrency, formatDateKey, formatKm } from '@/lib/format'
import { resolvePeriod } from '@/lib/period'
import { formatDocument } from '@/lib/validation'
import { useWorkspace } from '@/features/workspace/useWorkspace'
import { buildStatementHtml, countLabel, printStatement } from './driverStatement'
import { isRealTrip } from '@/services/financial/financialCalculations'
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
  const [printError, setPrintError] = useState<string | null>(null)
  const { name: company } = useWorkspace()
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
        // Cancelada ja saiu acima, entao o que nao e viagem aqui e folga.
        dayOff: !isRealTrip(trip),
      }))
      .sort((a, b) => b.trip.startDateKey.localeCompare(a.trip.startDateKey))

    const inTripsCents = rows.reduce((acc, r) => acc + r.costCents, 0)

    /*
     * "Solta" so conta despesa sem tripId E dentro do periodo exato escolhido.
     * A margem de LINKED_ENTRY_MARGIN_DAYS existe para achar despesa de viagem
     * lancada com atraso — nao serve pra despesa solta, que nao tem viagem
     * pra justificar puxar dado de 20 dias pra la e pra ca. Sem este filtro,
     * um "Hoje" mostrava adiantamentos de 3 semanas como se fossem de hoje.
     */
    const looseCents = driverExpenses
      .filter(
        (e) =>
          !e.tripId && e.dateKey >= period.startDateKey && e.dateKey <= period.endDateKey
      )
      .reduce((acc, e) => acc + e.amountCents, 0)

    return {
      rows,
      totalCents: inTripsCents + looseCents,
      looseCents,
      distanceKm: rows.reduce((acc, r) => acc + (r.trip.distanceKm ?? 0), 0),
    }
  }, [driver, trips.data, expenses.data, period])

  const loading = trips.isLoading || expenses.isLoading
  const failed = trips.isError || expenses.isError

  function exportPdf() {
    if (!driver || !data) return
    setPrintError(null)

    const html = buildStatementHtml({
      company,
      driverName: driver.name,
      // formatDocument devolve "—" quando não há CPF, e "CPF: —" impresso num
      // documento parece campo que ficou por preencher. Melhor omitir a linha.
      driverDocument: driver.cpf ? formatDocument(driver.cpf) : undefined,
      periodLabel: period.label,
      startDateKey: period.startDateKey,
      endDateKey: period.endDateKey,
      lines: data.rows.map(({ trip, costCents, dayOff }) => ({
        label: trip.name || trip.destination || trip.routeLabel || trip.code,
        dateKey: trip.startDateKey,
        distanceKm: trip.distanceKm,
        costCents,
        dayOff,
      })),
      totalCents: data.totalCents,
      looseCents: data.looseCents,
      distanceKm: data.distanceKm,
      issuedAtKey: toDateKey(new Date()),
    })

    if (!printStatement(html)) {
      setPrintError(
        'O navegador bloqueou a janela do documento. Libere pop-ups para este site e tente de novo.'
      )
    }
  }

  return (
    <Modal
      open={driver !== null}
      onClose={onClose}
      title={driver?.name ?? ''}
      description="Viagens dirigidas e quanto custou no período"
      size="xl"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <PeriodSelect value={periodId} onChange={setPeriodId} />

          <button
            type="button"
            onClick={exportPdf}
            disabled={!data || data.rows.length === 0 || loading || failed}
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm font-semibold text-ink hover:bg-background disabled:opacity-40"
          >
            <FileDown className="size-4" />
            Exportar PDF
          </button>
        </div>

        {data && !loading && !failed && (
          <p className="text-sm text-muted">
            <span className="font-semibold text-ink">{countLabel(data.rows)}</span> ·{' '}
            <span className="font-semibold text-ink">{formatKm(data.distanceKm)}</span> ·{' '}
            <span className="font-semibold text-danger">
              {formatCurrency(data.totalCents)}
            </span>
          </p>
        )}
      </div>

      {printError && (
        <p className="mb-3 rounded-lg border border-warning/30 bg-amber-50 px-3 py-2 text-sm text-warning">
          {printError}
        </p>
      )}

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
              /*
                 Em tela estreita as tres colunas fixas (data, km, valor) somam
                 mais que a largura util do modal, e o nome com flex-1 encolhia
                 ate sumir: sobrava uma lista de numeros sem dizer de qual
                 viagem. Aqui o nome ocupa a linha inteira e os numeros descem
                 para a segunda; em tela larga volta a ser uma linha so.
              */
              <li key={trip.id} className="flex flex-wrap items-center gap-x-4 py-2.5">
                <Link
                  to={`/viagens/${trip.id}`}
                  onClick={onClose}
                  className="w-full truncate font-medium text-ink hover:text-blue hover:underline sm:w-auto sm:min-w-0 sm:flex-1"
                >
                  {trip.name || trip.destination || trip.routeLabel || trip.code}
                </Link>

                {/* mr-auto so tem efeito na linha que sobra espaco — a segunda,
                    no layout estreito. Em tela larga o nome ja consumiu a folga. */}
                <span className="tabular mr-auto shrink-0 text-sm text-muted">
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
