import { useMemo, useState } from 'react'
import { ArrowRight, Gauge } from 'lucide-react'
import { Link } from 'react-router'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card, CardHeader } from '@/components/ui/Card'
import { PeriodSelect, selectClass } from '@/components/ui/PeriodSelect'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { cn } from '@/lib/cn'
import {
  formatCurrency,
  formatDateKey,
  formatHours,
  formatKm,
  formatPercent,
} from '@/lib/format'
import { resolvePeriod } from '@/lib/period'
import { percentChange } from '@/services/financial/financialCalculations'
import { useReportData } from './useReportData'
import type { RankedTrip } from '@/services/financial/reportCalculations'

const kmPerLiter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function ReportsPage() {
  const [periodId, setPeriodId] = useState('month')
  const [vehicleId, setVehicleId] = useState('')

  const period = useMemo(() => resolvePeriod(periodId), [periodId])
  const data = useReportData(period, vehicleId || undefined)
  const { summary, previousSummary } = data

  const header = (
    <PageHeader
      title="Relatórios"
      subtitle={`${formatDateKey(period.startDateKey)} a ${formatDateKey(period.endDateKey)}`}
      actions={
        <>
          <select
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
            className={selectClass}
            aria-label="Veículo"
          >
            <option value="">Todos os veículos</option>
            {data.vehicles.map((vehicle) => (
              <option key={vehicle.id} value={vehicle.id}>
                {vehicle.name}
              </option>
            ))}
          </select>
          <PeriodSelect value={periodId} onChange={setPeriodId} />
        </>
      }
    />
  )

  if (data.isError) {
    return (
      <>
        {header}
        <Card>
          <ErrorState
            title="Não foi possível montar os relatórios."
            description="Nenhum número é exibido para não mostrar valor incompleto."
            onRetry={() => data.refetch()}
          />
        </Card>
      </>
    )
  }

  if (data.isLoading) {
    return (
      <>
        {header}
        <div className="space-y-5">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </>
    )
  }

  if (!data.ranked.length && summary.revenueCents === 0 && summary.totalExpensesCents === 0) {
    return (
      <>
        {header}
        <Card>
          <EmptyState
            title="Nada para relatar neste período."
            description="Registre viagens, receitas e despesas para o relatório ter o que analisar."
            action={
              <Link
                to="/viagens?novo=1"
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                Registrar viagem
              </Link>
            }
          />
        </Card>
      </>
    )
  }

  return (
    <>
      {header}

      <div className="space-y-5">
        {/* §24 — Financeiro */}
        <Card>
          <CardHeader
            title="Financeiro"
            subtitle="Comparado com o período anterior de mesma duração"
          />
          <div className="@container overflow-x-auto border-t border-line">
            <table className="w-full min-w-[560px] border-collapse">
              <thead className="bg-background/60">
                <tr>
                  <Th>Linha</Th>
                  <Th right>Período</Th>
                  <Th right>Anterior</Th>
                  <Th right>Variação</Th>
                </tr>
              </thead>
              <tbody>
                <MoneyRow
                  label="Receita total"
                  current={summary.revenueCents}
                  previous={previousSummary.revenueCents}
                />
                <MoneyRow
                  label="Custos operacionais"
                  current={summary.operationalCostsCents}
                  previous={previousSummary.operationalCostsCents}
                  cost
                />
                <MoneyRow
                  label="Custos fixos"
                  current={summary.fixedCostsCents}
                  previous={previousSummary.fixedCostsCents}
                  cost
                />
                <MoneyRow
                  label="Despesas extras"
                  current={summary.extraExpensesCents}
                  previous={previousSummary.extraExpensesCents}
                  cost
                />
                <MoneyRow
                  label="Gastos totais"
                  current={summary.totalExpensesCents}
                  previous={previousSummary.totalExpensesCents}
                  cost
                  strong
                />
                <MoneyRow
                  label="Lucro"
                  current={summary.profitCents}
                  previous={previousSummary.profitCents}
                  strong
                />
                <tr className="border-t border-line">
                  <td className="px-4 py-3 text-sm font-semibold text-ink">Margem</td>
                  <td className="tabular px-4 py-3 text-right text-sm font-semibold text-ink">
                    {formatPercent(summary.profitMarginPct)}
                  </td>
                  <td className="tabular px-4 py-3 text-right text-sm text-muted">
                    {formatPercent(previousSummary.profitMarginPct)}
                  </td>
                  <td className="px-4 py-3 text-right text-sm text-muted">—</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>

        {/* §24 — Eficiência */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader title="Por quilômetro" subtitle={formatKm(summary.totalKm)} />
            <div className="px-5 pt-2 pb-4">
              <Line label="Receita / km" value={formatCurrency(summary.revenuePerKmCents)} />
              <Line label="Gasto / km" value={formatCurrency(summary.expensePerKmCents)} />
              <Line
                label="Lucro / km"
                value={formatCurrency(summary.profitPerKmCents)}
                strong
              />
            </div>
          </Card>

          <Card>
            <CardHeader title="Por hora" subtitle={formatHours(summary.workedHours)} />
            <div className="px-5 pt-2 pb-4">
              <Line label="Receita / hora" value={formatCurrency(summary.revenuePerHourCents)} />
              <Line label="Gasto / hora" value={formatCurrency(summary.expensePerHourCents)} />
              <Line
                label="Lucro / hora"
                value={formatCurrency(summary.profitPerHourCents)}
                strong
              />
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Por dia trabalhado"
              subtitle={`${summary.workedDays} dias com viagem ou receita`}
            />
            <div className="px-5 pt-2 pb-4">
              <Line
                label="Receita / dia"
                value={formatCurrency(summary.revenuePerWorkedDayCents)}
              />
              <Line
                label="Gasto / dia"
                value={formatCurrency(summary.expensePerWorkedDayCents)}
              />
              <Line
                label="Lucro / dia"
                value={formatCurrency(summary.profitPerWorkedDayCents)}
                strong
              />
            </div>
          </Card>
        </section>

        {/* Consumo — só existe com odômetro e tanque cheio */}
        <Card>
          <CardHeader
            title="Consumo real"
            subtitle="Medido entre dois abastecimentos de tanque cheio"
            action={
              data.fleetKmPerLiter !== null ? (
                <span className="flex items-center gap-2 rounded-lg bg-background px-3 py-1.5">
                  <Gauge className="size-4 text-muted" />
                  <span className="tabular text-sm font-bold text-ink">
                    {kmPerLiter.format(data.fleetKmPerLiter)} km/L
                  </span>
                  <span className="text-xs text-muted">na frota</span>
                </span>
              ) : undefined
            }
          />
          {data.efficiency.size === 0 ? (
            <p className="border-t border-line px-5 py-8 text-center text-sm text-muted">
              Registre abastecimentos com odômetro e tanque cheio para medir o consumo.
              Sem os dois não dá para saber quanto rodou nem quanto coube.
            </p>
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {[...data.efficiency.values()].map((entry) => {
                const vehicle = data.vehicles.find((v) => v.id === entry.vehicleId)
                return (
                  <li
                    key={entry.vehicleId}
                    className="flex flex-wrap items-center gap-3 px-5 py-3"
                  >
                    <span className="min-w-40 flex-1 text-sm font-medium text-ink">
                      {vehicle?.name ?? 'Veículo'}
                    </span>
                    <span className="tabular text-sm text-muted">
                      {formatKm(entry.distanceKm)}
                    </span>
                    <span className="tabular text-sm text-muted">
                      {kmPerLiter.format(entry.liters)} L
                    </span>
                    <span className="text-xs text-muted">
                      {entry.measurements} trecho{entry.measurements === 1 ? '' : 's'}
                    </span>
                    <span className="tabular w-28 text-right text-sm font-bold text-ink">
                      {entry.kmPerLiter === null
                        ? '—'
                        : `${kmPerLiter.format(entry.kmPerLiter)} km/L`}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        {/* §24 — Viagens */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <TripRanking
            title="Viagens mais lucrativas"
            subtitle={`Média de ${formatCurrency(data.averageProfitPerTrip)} por viagem`}
            rows={data.bestTrips}
          />
          <TripRanking
            title="Viagens menos lucrativas"
            subtitle="Onde o frete não cobriu o custo"
            rows={data.worstTrips}
          />
        </section>

        {/* §24 — Destinos e veículos */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title="Destinos mais rentáveis" subtitle="Agrupado por destino" />
            <GroupTable
              rows={data.destinations.slice(0, 8).map((g) => ({
                key: g.key,
                label: g.label,
                meta: `${g.tripCount} viagem${g.tripCount === 1 ? '' : 's'} · ${formatKm(g.distanceKm)}`,
                profit: g.profitCents,
                extra: formatCurrency(g.profitPerKmCents),
                extraLabel: 'por km',
              }))}
            />
          </Card>

          <Card>
            <CardHeader title="Rentabilidade por veículo" subtitle="Quem custa mais por km" />
            <GroupTable
              rows={data.byVehicle.map((g) => ({
                key: g.key,
                label: g.label,
                meta: `${g.tripCount} viagem${g.tripCount === 1 ? '' : 's'} · ${formatKm(g.distanceKm)}`,
                profit: g.profitCents,
                extra: formatCurrency(g.costPerKmCents),
                extraLabel: 'custo/km',
              }))}
            />
          </Card>
        </section>

        {/* §24 — Custos */}
        <Card>
          <CardHeader title="Custos por categoria" subtitle="Do maior para o menor" />
          {data.costDistribution.length === 0 ? (
            <p className="border-t border-line px-5 py-8 text-center text-sm text-muted">
              Nenhuma despesa no período.
            </p>
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {data.costDistribution.map((slice) => (
                <li
                  key={slice.categoryId}
                  className="flex items-center gap-3 px-5 py-3 text-sm"
                >
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ background: slice.color ?? '#94A3B8' }}
                  />
                  <span className="flex-1 text-ink">{slice.name}</span>
                  <span className="tabular w-20 text-right font-semibold text-ink">
                    {formatPercent(slice.percent)}
                  </span>
                  <span className="tabular w-32 text-right text-danger">
                    {formatCurrency(slice.totalCents)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}

function Th({ children, right = false }: { children: string; right?: boolean }) {
  return (
    <th
      className={cn(
        'px-4 py-2.5 font-mono text-[11px] font-bold tracking-wider text-muted uppercase',
        right ? 'text-right' : 'text-left'
      )}
    >
      {children}
    </th>
  )
}

function MoneyRow({
  label,
  current,
  previous,
  cost = false,
  strong = false,
}: {
  label: string
  current: number
  previous: number
  cost?: boolean
  strong?: boolean
}) {
  const change = percentChange(current, previous)
  /*
   * Em custo, subir é ruim — o verde/vermelho da variação inverte. Sem isso,
   * "gastos +30%" apareceria em verde e leria como boa notícia.
   *
   * Zero exato fica cinza: pintar de verde sugeriria melhora onde nada mudou.
   */
  const good = change === null || change === 0 ? null : cost ? change < 0 : change > 0

  return (
    <tr className="border-t border-line">
      <td className={cn('px-4 py-3 text-sm', strong ? 'font-semibold text-ink' : 'text-ink')}>
        {label}
      </td>
      <td
        className={cn(
          'tabular px-4 py-3 text-right text-sm',
          strong ? 'font-semibold' : '',
          cost ? 'text-danger' : current < 0 ? 'text-danger' : 'text-emerald-600'
        )}
      >
        {formatCurrency(current)}
      </td>
      <td className="tabular px-4 py-3 text-right text-sm text-muted">
        {formatCurrency(previous)}
      </td>
      <td
        className={cn(
          'tabular px-4 py-3 text-right text-sm font-medium',
          good === null ? 'text-muted' : good ? 'text-emerald-600' : 'text-danger'
        )}
      >
        {change === null ? '—' : `${change > 0 ? '+' : ''}${change.toFixed(1).replace('.', ',')}%`}
      </td>
    </tr>
  )
}

function Line({
  label,
  value,
  strong = false,
}: {
  label: string
  value: string
  strong?: boolean
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <span className="text-sm text-muted">{label}</span>
      <span
        className={cn('tabular text-sm', strong ? 'font-bold text-ink' : 'font-medium text-ink')}
      >
        {value}
      </span>
    </div>
  )
}

function TripRanking({
  title,
  subtitle,
  rows,
}: {
  title: string
  subtitle: string
  rows: RankedTrip[]
}) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader title={title} subtitle={subtitle} />
      {rows.length === 0 ? (
        <p className="border-t border-line px-5 py-8 text-center text-sm text-muted">
          Nenhuma viagem no período.
        </p>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {rows.map(({ trip, result }) => (
            <li key={trip.id} className="flex items-center gap-3 px-5 py-3">
              <div className="min-w-0 flex-1">
                <Link
                  to={`/viagens/${trip.id}`}
                  className="flex items-center gap-1.5 text-sm text-ink hover:text-blue"
                >
                  <span className="truncate">{trip.origin ?? '—'}</span>
                  <ArrowRight className="size-3 shrink-0 text-muted" />
                  <span className="truncate font-medium">
                    {trip.destination ?? trip.routeLabel ?? '—'}
                  </span>
                </Link>
                <p className="font-mono text-xs text-muted">
                  {trip.code} · {formatKm(trip.distanceKm)} ·{' '}
                  {formatCurrency(result.profitPerKmCents)}/km
                </p>
              </div>
              <span
                className={cn(
                  'tabular shrink-0 text-sm font-bold',
                  result.profitCents < 0 ? 'text-danger' : 'text-emerald-600'
                )}
              >
                {formatCurrency(result.profitCents)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function GroupTable({
  rows,
}: {
  rows: {
    key: string
    label: string
    meta: string
    profit: number
    extra: string
    extraLabel: string
  }[]
}) {
  if (!rows.length) {
    return (
      <p className="border-t border-line px-5 py-8 text-center text-sm text-muted">
        Nada para agrupar no período.
      </p>
    )
  }

  return (
    <ul className="divide-y divide-line border-t border-line">
      {rows.map((row) => (
        <li key={row.key} className="flex items-center gap-3 px-5 py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ink">{row.label}</p>
            <p className="text-xs text-muted">{row.meta}</p>
          </div>
          <div className="shrink-0 text-right">
            <p
              className={cn(
                'tabular text-sm font-bold',
                row.profit < 0 ? 'text-danger' : 'text-emerald-600'
              )}
            >
              {formatCurrency(row.profit)}
            </p>
            <p className="tabular text-xs text-muted">
              {row.extra} {row.extraLabel}
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}
