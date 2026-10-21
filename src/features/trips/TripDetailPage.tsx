import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, CircleAlert, Pencil, Plus } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { Card, CardHeader } from '@/components/ui/Card'
import { StatusBadge } from '@/components/ui/Badge'
import { ErrorState, Skeleton } from '@/components/ui/states'
import { cn } from '@/lib/cn'
import { useCategories } from '@/features/categories/useCategories'
import { useClients } from '@/features/clients/useClients'
import { useDrivers } from '@/features/drivers/useDrivers'
import { useVehicles } from '@/features/vehicles/useVehicles'
import { ExpenseFormModal } from '@/features/expenses/ExpenseFormModal'
import { CategoryChip } from '@/features/expenses/ExpensesPage'
import { useTripExpenses } from '@/features/expenses/useExpenses'
import { RevenueFormModal } from '@/features/revenues/RevenueFormModal'
import { useTripRevenues } from '@/features/revenues/useRevenues'
import {
  formatCurrency,
  formatDateKey,
  formatHours,
  formatKm,
  formatKmPerLiter,
  formatLiters,
  formatPercent,
  formatTons,
} from '@/lib/format'
import { useDieselCategoryId } from '@/features/fuel/useFuelLogs'
import { useFreightDefaults } from '@/features/freight/useFreightDefaults'
import { estimateTripFuel, reconcileTripFuel } from '@/services/financial/fuelEstimate'
import {
  calculateTripProfitability,
  isProvisional,
  maintenanceReserveCents,
} from '@/services/financial/tripCalculations'
import { TripFormModal } from './TripFormModal'
import { useTrip } from './useTrips'
import type { Expense, Revenue } from '@/types'

type Tab = 'resumo' | 'receitas' | 'despesas'

export function TripDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { data: trip, isLoading, isError, refetch } = useTrip(id)
  const revenues = useTripRevenues(id)
  const expenses = useTripExpenses(id)

  const { data: vehicles } = useVehicles()
  const { data: drivers } = useDrivers()
  const { data: clients } = useClients()
  const { data: categories } = useCategories()

  const [tab, setTab] = useState<Tab>('resumo')
  const [editOpen, setEditOpen] = useState(false)
  const [revenueOpen, setRevenueOpen] = useState(false)
  const [expenseOpen, setExpenseOpen] = useState(false)
  const [editingRevenue, setEditingRevenue] = useState<Revenue | undefined>()
  const [editingExpense, setEditingExpense] = useState<Expense | undefined>()

  // A consulta por tripId nao ordena (evita indice composto), entao a ordem
  // e feita aqui. Sem isto os lancamentos sairiam em ordem arbitraria.
  const tripRevenues = useMemo(
    () => [...(revenues.data ?? [])].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [revenues.data]
  )
  const tripExpenses = useMemo(
    () => [...(expenses.data ?? [])].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [expenses.data]
  )

  const categoryById = useMemo(
    () => new Map((categories ?? []).map((c) => [c.id, c])),
    [categories]
  )

  /**
   * Aqui a rentabilidade é exata: os lançamentos vêm por `tripId`, não por
   * período. A listagem de viagens usa uma janela de datas e pode divergir
   * quando o custo foi lançado muito depois — esta tela é a que vale.
   */
  const result = useMemo(
    () =>
      trip ? calculateTripProfitability(trip, tripRevenues, tripExpenses) : null,
    [trip, tripRevenues, tripExpenses]
  )

  /*
   * Diesel rateado por km. Só existe quando a viagem NÃO tem diesel próprio
   * lançado — se tem, o número real já está nos gastos e estimar por cima
   * contaria o mesmo combustível duas vezes.
   */
  const fuelDefaults = useFreightDefaults()
  const dieselCategoryId = useDieselCategoryId()

  const fuelEstimate = useMemo(
    () =>
      trip
        ? estimateTripFuel({
            trip,
            efficiency: fuelDefaults.efficiency,
            fleetKmPerLiter: fuelDefaults.fleetKmPerLiter,
            pricePerLiterCents: fuelDefaults.lastDieselPriceCents,
            tripExpenses: tripExpenses,
            dieselCategoryId,
          })
        : null,
    [trip, tripExpenses, fuelDefaults, dieselCategoryId]
  )

  /*
   * Confere o diesel lancado contra o que o percurso deveria consumir.
   * Complementa a estimativa acima: aquela age quando NAO ha diesel; esta,
   * quando ha, mas pode estar incompleto.
   */
  const fuelCheck = useMemo(
    () =>
      trip
        ? reconcileTripFuel({
            trip,
            efficiency: fuelDefaults.efficiency,
            fleetKmPerLiter: fuelDefaults.fleetKmPerLiter,
            pricePerLiterCents: fuelDefaults.lastDieselPriceCents,
            tripExpenses,
            dieselCategoryId,
          })
        : null,
    [trip, tripExpenses, fuelDefaults, dieselCategoryId]
  )

  const reserveCents = trip ? maintenanceReserveCents(trip) : null
  const profitAfterProvisions =
    (result?.profitCents ?? 0) - (fuelEstimate?.cents ?? 0) - (reserveCents ?? 0)

  const costByCategory = useMemo(() => {
    const totals = new Map<string, number>()
    for (const expense of tripExpenses) {
      totals.set(expense.categoryId, (totals.get(expense.categoryId) ?? 0) + expense.amountCents)
    }
    return [...totals.entries()]
      .map(([categoryId, cents]) => ({ category: categoryById.get(categoryId), cents }))
      .sort((a, b) => b.cents - a.cents)
  }, [tripExpenses, categoryById])

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  /*
   * Se a busca dos lançamentos falhar, a tela NÃO pode mostrar R$ 0,00: um
   * zero plausível é pior que um erro, porque o usuário acredita nele. Foi
   * exatamente o que aconteceu quando a consulta pedia um índice inexistente.
   */
  if (revenues.isError || expenses.isError) {
    return (
      <Card>
        <ErrorState
          title="Não foi possível carregar os lançamentos desta viagem."
          description="Os valores não são exibidos para não mostrar número errado."
          onRetry={() => {
            revenues.refetch()
            expenses.refetch()
          }}
        />
      </Card>
    )
  }

  if (isError || !trip || !result) {
    return (
      <Card>
        <ErrorState
          title="Viagem não encontrada."
          description="Ela pode ter sido excluída em outro dispositivo."
          onRetry={() => refetch()}
        />
      </Card>
    )
  }

  const route =
    trip.origin || trip.destination ? (
      <span className="flex flex-wrap items-center gap-2">
        <span>{trip.origin ?? '—'}</span>
        <ArrowRight className="size-5 text-muted" />
        <span>{trip.destination ?? '—'}</span>
      </span>
    ) : (
      (trip.routeLabel ?? 'Viagem sem rota informada')
    )

  return (
    <>
      <Link
        to="/viagens"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="size-4" />
        Voltar para viagens
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-sm font-bold text-muted">{trip.code}</span>
            <StatusBadge status={trip.status} />
          </div>
          <h1 className="mt-1 text-[28px] leading-tight font-bold text-ink">
            {trip.name || route}
          </h1>
          {trip.name && <p className="mt-1 text-sm text-muted">{route}</p>}
          <p className="mt-1 text-sm text-muted">
            {formatDateKey(trip.startDateKey)}
            {trip.endDateKey && trip.endDateKey !== trip.startDateKey
              ? ` até ${formatDateKey(trip.endDateKey)}`
              : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-background"
        >
          <Pencil className="size-4" />
          Editar viagem
        </button>
      </div>

      {/* §14 — os seis números que dizem se a viagem valeu a pena */}
      <section className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-6">
        <Metric label="Receita" value={formatCurrency(result.revenueCents)} tone="revenue" />
        <Metric label="Gastos" value={formatCurrency(result.expensesCents)} tone="expense" />
        <Metric
          label="Lucro"
          value={formatCurrency(result.profitCents)}
          tone={result.profitCents < 0 ? 'expense' : 'revenue'}
          emphasis
        />
        <Metric label="Margem" value={formatPercent(result.marginPct)} />
        <Metric label="Quilômetros" value={formatKm(trip.distanceKm)} />
        <Metric label="Lucro / km" value={formatCurrency(result.profitPerKmCents)} />
      </section>

      {/* Os seis cards acima misturam receita cheia com custo parcial enquanto
          a viagem roda. Sem este aviso, o número tem a mesma cara do de uma
          viagem fechada. */}
      {isProvisional(trip) && (
        <div className="mb-5 flex items-start gap-3 rounded-xl border border-warning/30 bg-amber-50 px-4 py-3">
          <CircleAlert className="mt-0.5 size-5 shrink-0 text-warning" />
          <div className="min-w-0 text-sm">
            <p className="font-bold text-warning">
              Viagem {trip.status === 'planned' ? 'ainda não iniciada' : 'em andamento'} —
              números parciais
            </p>
            <p className="mt-0.5 text-muted">
              O lucro considera a receita inteira, mas só os custos lançados até agora:
              diesel do resto do percurso, pedágio e acerto do motorista ainda podem
              entrar. Marque a viagem como concluída para o número fechar.
            </p>
          </div>
        </div>
      )}

      {/* Diesel lançado x esperado. Só aparece quando a viagem TEM diesel —
          sem diesel, quem responde é o bloco de estimativa mais abaixo. */}
      {fuelCheck && (
        <div className="mb-5 rounded-xl border border-line bg-surface px-5 py-4">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            <div>
              <p className="font-mono text-[11px] font-bold tracking-wider text-muted uppercase">
                Diesel lançado
              </p>
              <p className="tabular mt-0.5 text-xl font-bold text-ink">
                {formatCurrency(fuelCheck.spentCents)}
              </p>
            </div>

            <div>
              <p className="font-mono text-[11px] font-bold tracking-wider text-muted uppercase">
                Esperado pelo percurso
              </p>
              <p className="tabular mt-0.5 text-xl font-bold text-muted">
                ~ {formatCurrency(fuelCheck.expectedCents)}
              </p>
            </div>

            <div>
              <p className="font-mono text-[11px] font-bold tracking-wider text-muted uppercase">
                {fuelCheck.missingCents > 0 ? 'Faltaria lançar' : 'Lançado a mais'}
              </p>
              <p
                className={cn(
                  'tabular mt-0.5 text-xl font-bold',
                  fuelCheck.missingCents > 0 ? 'text-warning' : 'text-emerald-600'
                )}
              >
                ~ {formatCurrency(Math.abs(fuelCheck.missingCents))}
              </p>
            </div>

            <p className="min-w-0 basis-full text-xs text-muted">
              {formatKm(trip.distanceKm)} · consumo medido{' '}
              {formatKmPerLiter(fuelCheck.measuredKmPerLiter)} · diesel a{' '}
              {formatCurrency(fuelDefaults.lastDieselPriceCents)}/L
            </p>
          </div>

          {/* A contradição é o achado mais valioso: ou faltam abastecimentos,
              ou a medição de consumo está errada. O sistema não sabe qual. */}
          {fuelCheck.divergent && (
            <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-warning">
              <CircleAlert className="mt-0.5 size-4 shrink-0" />
              <span>
                O diesel lançado nesta viagem dá{' '}
                <b>{formatKmPerLiter(fuelCheck.impliedKmPerLiter)}</b>, bem diferente
                dos <b>{formatKmPerLiter(fuelCheck.measuredKmPerLiter)}</b> medidos nos
                abastecimentos. Ou faltam abastecimentos nesta viagem, ou o odômetro de
                algum abastecimento foi digitado errado — vale conferir os dois.
              </span>
            </p>
          )}
        </div>
      )}

      <div className="mb-4 flex gap-1 border-b border-line">
        {(
          [
            ['resumo', 'Resumo'],
            ['receitas', `Receitas (${tripRevenues.length})`],
            ['despesas', `Despesas (${tripExpenses.length})`],
          ] as [Tab, string][]
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={cn(
              '-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors',
              tab === value
                ? 'border-primary text-ink'
                : 'border-transparent text-muted hover:text-ink'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Provisões: diesel rateado e reserva de manutenção. Borda tracejada e
          `~` porque nenhum dos dois é dinheiro lançado — o real está nos
          cards acima. */}
      {tab === 'resumo' && (fuelEstimate || reserveCents !== null) && (
        <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-dashed border-line bg-surface px-5 py-4">
          {fuelEstimate && (
            <div>
              <p className="font-mono text-[11px] font-bold tracking-wider text-muted uppercase">
                Diesel estimado
              </p>
              <p className="tabular mt-0.5 text-xl font-bold text-ink">
                ~ {formatCurrency(fuelEstimate.cents)}
              </p>
            </div>
          )}

          {reserveCents !== null && (
            <div>
              <p className="font-mono text-[11px] font-bold tracking-wider text-muted uppercase">
                Reserva de m.
              </p>
              <p className="tabular mt-0.5 text-xl font-bold text-ink">
                ~ {formatCurrency(reserveCents)}
              </p>
            </div>
          )}

          <div>
            <p className="font-mono text-[11px] font-bold tracking-wider text-muted uppercase">
              Lucro descontando
            </p>
            <p
              className={cn(
                'tabular mt-0.5 text-xl font-bold',
                profitAfterProvisions < 0 ? 'text-danger' : 'text-emerald-600'
              )}
            >
              ~ {formatCurrency(profitAfterProvisions)}
            </p>
          </div>

          <p className="min-w-0 basis-full text-xs text-muted">
            {fuelEstimate && (
              <>
                Diesel: {formatKm(trip.distanceKm)} ·{' '}
                {formatKmPerLiter(fuelEstimate.kmPerLiter)}
                {fuelEstimate.basis === 'fleet'
                  ? ' (média da frota)'
                  : ' (deste veículo)'}{' '}
                · {formatCurrency(fuelEstimate.pricePerLiterCents)}/L ·{' '}
                {formatLiters(fuelEstimate.liters)}
                <br />
              </>
            )}
            {reserveCents !== null && (
              <>
                Reserva: {formatKm(trip.distanceKm)} ×{' '}
                {formatCurrency(trip.maintenanceReservePerKmCents)}/km
                <br />
              </>
            )}
            {/* O usuário precisa saber que estes números não são dinheiro lançado. */}
            Nenhum dos dois entra nos gastos do período — o diesel real vem do
            abastecimento e a manutenção real, da oficina.
          </p>
        </div>
      )}

      {tab === 'resumo' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title="Operação" />
            <div className="divide-y divide-line px-5 pt-2 pb-4">
              <Row
                label="Veículo"
                value={
                  vehicles?.find((v) => v.id === trip.vehicleId)?.name ?? 'Não informado'
                }
              />
              <Row
                label="Motorista"
                value={drivers?.find((d) => d.id === trip.driverId)?.name ?? 'Não informado'}
              />
              <Row
                label="Cliente"
                value={clients?.find((c) => c.id === trip.clientId)?.name ?? 'Não informado'}
              />
              <Row label="Toneladas" value={formatTons(trip.weightTons)} />
              <Row label="Horas trabalhadas" value={formatHours(trip.workedHours)} />
              <Row label="Lucro por hora" value={formatCurrency(result.profitPerHourCents)} />
              {trip.routeLabel && <Row label="Rótulo da rota" value={trip.routeLabel} />}
            </div>
            {trip.notes && (
              <p className="border-t border-line px-5 py-4 text-sm text-muted">{trip.notes}</p>
            )}
          </Card>

          <Card>
            <CardHeader title="Custos por categoria" subtitle="Onde o dinheiro da viagem foi" />
            {costByCategory.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted">
                Nenhuma despesa lançada nesta viagem.
              </p>
            ) : (
              <ul className="divide-y divide-line px-5 pt-2 pb-4">
                {costByCategory.map(({ category, cents }) => (
                  <li
                    key={category?.id ?? 'sem'}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <CategoryChip category={category} />
                    <span className="tabular font-semibold text-ink">
                      {formatCurrency(cents)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === 'receitas' && (
        <EntryList
          title="Receitas da viagem"
          addLabel="Adicionar receita"
          onAdd={() => {
            setEditingRevenue(undefined)
            setRevenueOpen(true)
          }}
          empty="Nenhuma receita lançada nesta viagem."
          items={tripRevenues.map((revenue) => ({
            id: revenue.id,
            dateKey: revenue.dateKey,
            title: revenue.description ?? 'Receita sem descrição',
            meta: <StatusBadge status={revenue.status} kind="revenue" />,
            amount: formatCurrency(revenue.amountCents),
            positive: true,
            onEdit: () => {
              setEditingRevenue(revenue)
              setRevenueOpen(true)
            },
          }))}
        />
      )}

      {tab === 'despesas' && (
        <EntryList
          title="Despesas da viagem"
          addLabel="Adicionar despesa"
          onAdd={() => {
            setEditingExpense(undefined)
            setExpenseOpen(true)
          }}
          empty="Nenhuma despesa lançada nesta viagem."
          items={tripExpenses.map((expense) => ({
            id: expense.id,
            dateKey: expense.dateKey,
            title: expense.description ?? expense.vendorName ?? 'Despesa sem descrição',
            meta: <CategoryChip category={categoryById.get(expense.categoryId)} />,
            amount: formatCurrency(expense.amountCents),
            positive: false,
            onEdit: () => {
              setEditingExpense(expense)
              setExpenseOpen(true)
            },
          }))}
        />
      )}

      <TripFormModal open={editOpen} trip={trip} onClose={() => setEditOpen(false)} />
      <RevenueFormModal
        open={revenueOpen}
        revenue={editingRevenue}
        defaultTripId={trip.id}
        onClose={() => setRevenueOpen(false)}
      />
      <ExpenseFormModal
        open={expenseOpen}
        expense={editingExpense}
        defaultTripId={trip.id}
        onClose={() => setExpenseOpen(false)}
      />
    </>
  )
}

function Metric({
  label,
  value,
  tone,
  emphasis = false,
}: {
  label: string
  value: string
  tone?: 'revenue' | 'expense'
  emphasis?: boolean
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border px-3 py-3.5 sm:px-4',
        emphasis
          ? 'border-navy bg-navy shadow-[0_8px_24px_rgba(7,43,83,0.18)]'
          : 'border-line bg-surface'
      )}
    >
      <p
        className={cn(
          'font-mono text-[11px] font-bold tracking-wider uppercase',
          emphasis ? 'text-white/60' : 'text-muted'
        )}
      >
        {label}
      </p>
      <p
        className={cn(
          // Mesma razao do card de Despesas: duas colunas a 390px nao comportam
          // valor de cinco digitos a 20px.
          'tabular mt-1 text-lg font-bold sm:text-xl',
          emphasis
            ? 'text-white'
            : tone === 'revenue'
              ? 'text-emerald-600'
              : tone === 'expense'
                ? 'text-danger'
                : 'text-ink'
        )}
      >
        {value}
      </p>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2.5">
      <span className="text-sm text-muted">{label}</span>
      <span className="text-sm font-medium text-ink">{value}</span>
    </div>
  )
}

type EntryItem = {
  id: string
  dateKey: string
  title: string
  meta: React.ReactNode
  amount: string
  positive: boolean
  onEdit: () => void
}

function EntryList({
  title,
  addLabel,
  onAdd,
  items,
  empty,
}: {
  title: string
  addLabel: string
  onAdd: () => void
  items: EntryItem[]
  empty: string
}) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-3 px-5 py-4">
        <h3 className="text-lg font-bold text-ink">{title}</h3>
        {/* §14 — ação rápida: lançar sem sair da viagem */}
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          <Plus className="size-4" strokeWidth={3} />
          {addLabel}
        </button>
      </div>

      {items.length === 0 ? (
        <p className="border-t border-line px-5 py-10 text-center text-sm text-muted">{empty}</p>
      ) : (
        <ul className="border-t border-line">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3 last:border-b-0 hover:bg-background/50"
            >
              <span className="tabular w-24 shrink-0 text-sm text-muted">
                {formatDateKey(item.dateKey)}
              </span>
              <span className="min-w-0 flex-1 text-sm text-ink">{item.title}</span>
              <span className="text-sm">{item.meta}</span>
              <span
                className={cn(
                  'tabular w-32 shrink-0 text-right text-sm font-semibold',
                  item.positive ? 'text-emerald-600' : 'text-danger'
                )}
              >
                {item.positive ? '+' : '−'} {item.amount}
              </span>
              <button
                type="button"
                onClick={item.onEdit}
                aria-label="Editar lançamento"
                className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-background hover:text-ink"
              >
                <Pencil className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
