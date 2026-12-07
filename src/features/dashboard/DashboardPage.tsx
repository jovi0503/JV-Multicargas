import { useMemo, useState } from 'react'
import { Gauge, RefreshCw, Route, TrendingDown, TrendingUp, Wallet, Wrench } from 'lucide-react'
import { Link } from 'react-router'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card, CardHeader } from '@/components/ui/Card'
import { PeriodSelect, selectClass } from '@/components/ui/PeriodSelect'
import { MetricRow, StatCard } from '@/components/ui/StatCard'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import {
  formatCurrency,
  formatDateKey,
  formatHours,
  formatKm,
  formatPercent,
} from '@/lib/format'
import { resolvePeriod } from '@/lib/period'
import { RecurringAlert } from '@/features/recurring/RecurringAlert'
import { CostDistributionChart } from './CostDistributionChart'
import { FinancialEvolutionChart } from './FinancialEvolutionChart'
import { RecentTripsTable } from './RecentTripsTable'
import { useDashboardData } from './useDashboardData'
import { useEvolutionData, type EvolutionMode } from './useEvolutionData'

export function DashboardPage() {
  const [periodId, setPeriodId] = useState('month')
  const [vehicleId, setVehicleId] = useState('')
  const [evolutionMode, setEvolutionMode] = useState<EvolutionMode>('monthly')

  const period = useMemo(() => resolvePeriod(periodId), [periodId])
  const data = useDashboardData(period, vehicleId || undefined)
  const evolution = useEvolutionData(evolutionMode, vehicleId || undefined)

  const { summary, deltas, operational } = data

  const header = (
    <PageHeader
      title="Visão Geral"
      subtitle="Acompanhe o desempenho financeiro e operacional do período"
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
                {vehicle.name} · {vehicle.plate}
              </option>
            ))}
          </select>

          <PeriodSelect value={periodId} onChange={setPeriodId} />

          <button
            type="button"
            onClick={() => data.refetch()}
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm font-semibold text-ink hover:bg-background"
          >
            <RefreshCw className="size-4" />
            Atualizar
          </button>
        </>
      }
    />
  )

  /*
   * Erro antes de qualquer número. O painel soma quatro consultas; se uma
   * falhar, os totais ficam menores e ainda assim plausíveis — e o usuário
   * acredita neles. Melhor não mostrar nada.
   */
  if (data.isError) {
    return (
      <>
        {header}
        <Card>
          <ErrorState
            title="Não foi possível carregar os dados do período."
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
            <Skeleton className="h-44 xl:col-span-2" />
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <Skeleton className="h-96 lg:col-span-2" />
            <Skeleton className="h-96 lg:col-span-3" />
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      {header}

      {/* Antes dos números e fora do `isEmpty`: mês sem viagem nenhuma ainda
          pode ter financiamento vencido, e é justamente aí que o aviso importa. */}
      <RecurringAlert />

      {data.isEmpty ? (
        <Card>
          <EmptyState
            title="Nenhum lançamento encontrado neste período."
            description={`Nada registrado entre ${formatDateKey(period.startDateKey)} e ${formatDateKey(period.endDateKey)}. Comece registrando uma viagem, receita ou despesa.`}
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
      ) : (
        <div className="space-y-5">
          {/* cinco cards principais, lucro em destaque */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
            <div className="xl:col-span-2">
              <StatCard
                hero
                icon={Wallet}
                title="LUCRO DO PERÍODO"
                subtitle={period.label}
                value={formatCurrency(summary.profitCents)}
                delta={deltas.profit}
                deltaLabel={data.comparisonLabel}
                footer={{ label: 'Ver relatório', to: '/relatorios' }}
              >
                <p className="text-xs text-white/60">
                  Margem de lucro{' '}
                  <span className="font-semibold text-white">
                    {formatPercent(summary.profitMarginPct)}
                  </span>
                </p>
              </StatCard>
            </div>

            <StatCard
              icon={TrendingUp}
              title="RECEITA"
              subtitle="Total no período"
              value={formatCurrency(summary.revenueCents)}
              delta={deltas.revenue}
              deltaLabel="vs anterior"
            />

            <StatCard
              icon={TrendingDown}
              title="GASTOS"
              subtitle="Custos do período"
              value={formatCurrency(summary.totalExpensesCents)}
              delta={deltas.expenses}
              deltaLabel="vs anterior"
            />

            <StatCard
              icon={Route}
              title="KM RODADOS"
              subtitle={`${summary.tripCount} viagens`}
              value={formatKm(summary.totalKm)}
              delta={deltas.km}
              deltaLabel="vs anterior"
            />

            <StatCard
              icon={Gauge}
              title="LUCRO / KM"
              subtitle={`${formatHours(summary.workedHours)} trabalhadas`}
              value={formatCurrency(summary.profitPerKmCents)}
              negative={(summary.profitPerKmCents ?? 0) < 0}
              delta={deltas.profitPerKm}
              deltaLabel="vs anterior"
            />
          </section>

          {/* Custos e evolucao */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <CostDistributionChart slices={data.costDistribution} />
            </div>
            <div className="lg:col-span-3">
              <FinancialEvolutionChart
                data={evolution.data}
                mode={evolutionMode}
                onModeChange={setEvolutionMode}
                loading={evolution.isLoading}
                error={evolution.isError}
              />
            </div>
          </section>

          {/* Rentabilidade e operacao */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader title="Rentabilidade" subtitle="Quanto rende cada unidade" />
              <div className="divide-y divide-line px-5 pt-2 pb-4">
                <div>
                  <MetricRow label="Receita / km" value={formatCurrency(summary.revenuePerKmCents)} />
                  <MetricRow label="Gasto / km" value={formatCurrency(summary.expensePerKmCents)} />
                  <MetricRow label="Lucro / km" value={formatCurrency(summary.profitPerKmCents)} emphasis />
                </div>
                <div>
                  <MetricRow label="Receita / hora" value={formatCurrency(summary.revenuePerHourCents)} />
                  <MetricRow label="Gasto / hora" value={formatCurrency(summary.expensePerHourCents)} />
                  <MetricRow label="Lucro / hora" value={formatCurrency(summary.profitPerHourCents)} emphasis />
                </div>
                <div>
                  <MetricRow
                    label={`Lucro / dia trabalhado (${summary.workedDays})`}
                    value={formatCurrency(summary.profitPerWorkedDayCents)}
                    emphasis
                  />
                </div>
              </div>
            </Card>

            <Card>
              <CardHeader title="Resumo operacional" subtitle={period.label} />
              <div className="px-5 pt-2 pb-4">
                <MetricRow label="Viagens concluídas" value={String(operational.completedTrips)} emphasis />
                <MetricRow label="Viagens em andamento" value={String(operational.inProgressTrips)} />
                <MetricRow label="Veículos ativos" value={String(operational.activeVehicles)} />
                <MetricRow label="Horas trabalhadas" value={formatHours(summary.workedHours)} />
                <MetricRow label="Dias trabalhados" value={String(summary.workedDays)} />
                <MetricRow label="Custos fixos" value={formatCurrency(summary.fixedCostsCents)} />
              </div>
            </Card>

            <Card className="flex flex-col">
              <CardHeader
                title="Próximas manutenções"
                subtitle="Vence por data ou por km, o que vier primeiro"
              />
              {data.upcomingMaintenance.length === 0 ? (
                <EmptyState
                  icon={Wrench}
                  title="Nada agendado."
                  description="Registre uma manutenção com próxima revisão para receber alerta aqui."
                />
              ) : (
                <ul className="divide-y divide-line px-5 pt-2 pb-4">
                  {data.upcomingMaintenance.map(({ record, vehicleName, overdue }) => (
                    <li key={record.id} className="flex items-start gap-3 py-3">
                      <span
                        className={
                          overdue
                            ? 'mt-1 size-2 shrink-0 rounded-full bg-danger'
                            : 'mt-1 size-2 shrink-0 rounded-full bg-warning'
                        }
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">
                          {record.description}
                        </p>
                        <p className="text-xs text-muted">
                          {vehicleName} ·{' '}
                          {record.nextDueDateKey
                            ? formatDateKey(record.nextDueDateKey)
                            : formatKm(record.nextDueOdometerKm)}
                        </p>
                      </div>
                      {overdue && (
                        <span className="ml-auto rounded-md bg-red-50 px-2 py-0.5 text-xs font-semibold text-danger">
                          Vencida
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </section>

          {/* Atividades recentes */}
          <RecentTripsTable rows={data.recentTrips} />
        </div>
      )}
    </>
  )
}
