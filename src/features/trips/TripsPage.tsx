import { useMemo, useState } from 'react'
import {
  ArrowRight,
  Copy,
  DollarSign,
  Fuel,
  Pencil,
  PiggyBank,
  Plus,
  Route,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react'
import { Link } from 'react-router'
import { PageHeader } from '@/components/layout/PageHeader'
import { StatusBadge } from '@/components/ui/Badge'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { PeriodSelect, selectClass } from '@/components/ui/PeriodSelect'
import { EmptyState } from '@/components/ui/states'
import { TRIP_STATUS } from '@/constants/status'
import { firestoreErrorMessage } from '@/firebase/errors'
import { useDrivers } from '@/features/drivers/useDrivers'
import { ExpenseFormModal } from '@/features/expenses/ExpenseFormModal'
import { useExpenses } from '@/features/expenses/useExpenses'
import { RevenueFormModal } from '@/features/revenues/RevenueFormModal'
import { useRevenues } from '@/features/revenues/useRevenues'
import { useVehicles } from '@/features/vehicles/useVehicles'
import { useDieselCategoryId } from '@/features/fuel/useFuelLogs'
import { useFreightDefaults } from '@/features/freight/useFreightDefaults'
import {
  estimateTripsFuel,
  fuelGapCents,
  reconcileTripsFuel,
} from '@/services/financial/fuelEstimate'
import { useNewParam } from '@/hooks/useNewParam'
import { cn } from '@/lib/cn'
import { addDaysToKey, toDateKey } from '@/lib/date'
import {
  formatCurrency,
  formatDateKey,
  formatKm,
  formatKmPerLiter,
  formatPercent,
  formatTons,
} from '@/lib/format'
import { resolvePeriod } from '@/lib/period'
import {
  calculateTripsProfitability,
  isProvisional,
  maintenanceReserveCents,
} from '@/services/financial/tripCalculations'
import { TripFormModal } from './TripFormModal'
import { nextTripCode } from './tripService'
import { useDeleteTrip, useDuplicateTrip, useTrips } from './useTrips'
import type { Trip, TripStatus } from '@/types'

const iconButton =
  'grid size-8 place-items-center rounded-lg text-muted hover:bg-background hover:text-ink'

/**
 * Margem para buscar lançamentos além do período das viagens.
 *
 * Uma viagem que começa dia 30 costuma ter pedágio e diesel lançados no mês
 * seguinte. Buscar só o período exato deixaria esses custos de fora e a viagem
 * apareceria mais lucrativa do que é. Buscar viagem por viagem resolveria com
 * exatidão, mas viraria uma consulta por linha (§45). A tela de detalhe busca
 * por tripId e é sempre exata — esta lista é a visão rápida.
 */
const LINKED_ENTRY_MARGIN_DAYS = 20

const plural = (n: number, singular: string, plural: string) =>
  `${n} ${n === 1 ? singular : plural}`

/** Diz exatamente o que a duplicação criou — é dinheiro entrando sem digitação. */
function copySummary({
  revenueCount,
  expenseCount,
  skippedCount,
}: {
  revenueCount: number
  expenseCount: number
  skippedCount: number
}): string {
  const copied = [
    revenueCount > 0 && plural(revenueCount, 'receita', 'receitas'),
    expenseCount > 0 && plural(expenseCount, 'despesa', 'despesas'),
  ].filter(Boolean)

  const parts = [
    copied.length ? `${copied.join(' e ')} copiadas` : 'sem lançamentos para copiar',
  ]

  // Abastecimento e manutenção ficam de fora de propósito — ver tripDuplication.
  if (skippedCount > 0) {
    parts.push(
      `${plural(skippedCount, 'despesa', 'despesas')} de abastecimento/manutenção não ${
        skippedCount === 1 ? 'foi copiada' : 'foram copiadas'
      }`
    )
  }

  return parts.join(' · ')
}

export function TripsPage() {
  const [periodId, setPeriodId] = useState('month')
  const [statusFilter, setStatusFilter] = useState<'' | TripStatus>('')
  const [vehicleFilter, setVehicleFilter] = useState('')

  const period = useMemo(() => resolvePeriod(periodId), [periodId])
  const widePeriod = useMemo(
    () => ({
      startDateKey: addDaysToKey(period.startDateKey, -LINKED_ENTRY_MARGIN_DAYS),
      endDateKey: addDaysToKey(period.endDateKey, LINKED_ENTRY_MARGIN_DAYS),
    }),
    [period]
  )

  const { data, isLoading, isError, refetch } = useTrips(period)
  const revenues = useRevenues(widePeriod)
  const expenses = useExpenses(widePeriod)
  const { data: vehicles } = useVehicles()
  const { data: drivers } = useDrivers()
  const remove = useDeleteTrip()
  const duplicate = useDuplicateTrip()

  const [editing, setEditing] = useState<Trip | undefined>()
  const [formOpen, setFormOpen] = useState(false)
  const [deleting, setDeleting] = useState<Trip | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  // Lançamento rápido a partir da lista: escolhe o tipo, depois abre o
  // formulário de sempre já com `tripId` preenchido — mesma mutação, mesmo
  // cache, então Extrato/Dashboard veem o lançamento sem nenhum código extra.
  //
  // `chooserOpen` é um estado à parte de `entryType`: o <dialog> nativo do
  // Modal dispara `onClose` tanto no Esc/backdrop quanto quando o React o
  // fecha programaticamente (aqui, ao trocar de tela). Se o onClose do
  // seletor zerasse `moneyTrip`, a troca para o formulário de receita
  // fecharia o próprio formulário no mesmo instante em que abriria.
  const [moneyTrip, setMoneyTrip] = useState<Trip | null>(null)
  const [chooserOpen, setChooserOpen] = useState(false)
  const [entryType, setEntryType] = useState<'revenue' | 'expense' | null>(null)

  // A cópia nasce na data de hoje, que pode estar fora do período em exibição
  // — nesse caso a linha nova não aparece na tabela. O aviso diz o que foi
  // criado e onde, senão o clique pareceria não ter feito nada.
  const [duplicated, setDuplicated] = useState<Awaited<
    ReturnType<typeof duplicate.mutateAsync>
  > | null>(null)
  const [duplicateError, setDuplicateError] = useState<string | null>(null)

  async function handleDuplicate(trip: Trip) {
    setDuplicateError(null)
    setDuplicated(null)
    try {
      setDuplicated(
        await duplicate.mutateAsync({
          trip,
          code: nextTripCode(trips),
          dateKey: toDateKey(new Date()),
        })
      )
    } catch (error) {
      setDuplicateError(firestoreErrorMessage(error))
    }
  }

  useNewParam(() => {
    setEditing(undefined)
    setFormOpen(true)
  })

  // `data ?? []` cria um array novo a cada render e derrubaria os useMemo
  // abaixo — inclusive o do cálculo de rentabilidade, que roda sobre todos
  // os lançamentos do período.
  const trips = useMemo(() => data ?? [], [data])

  const profitability = useMemo(
    () => calculateTripsProfitability(trips, revenues.data ?? [], expenses.data ?? []),
    [trips, revenues.data, expenses.data]
  )

  /*
   * Diesel estimado (§ pedido do cliente).
   *
   * Combustivel e comprado em tanque cheio e gasto ao longo de varias viagens,
   * entao o tanque inteiro cai na unica viagem vinculada ao abastecimento: ela
   * parece pessima e as outras parecem otimas. Ratear por km corrige a
   * comparacao entre rotas.
   *
   * Fica atras de um interruptor porque NAO e dinheiro: o diesel real ja esta
   * lancado. Somar os dois em silencio contaria o mesmo gasto duas vezes e o
   * lucro da viagem deixaria de bater com o extrato.
   */
  const [withFuel, setWithFuel] = useState(false)
  const fuelDefaults = useFreightDefaults()
  const dieselCategoryId = useDieselCategoryId()

  const fuelEstimates = useMemo(
    () =>
      estimateTripsFuel({
        trips,
        expenses: expenses.data ?? [],
        efficiency: fuelDefaults.efficiency,
        fleetKmPerLiter: fuelDefaults.fleetKmPerLiter,
        pricePerLiterCents: fuelDefaults.lastDieselPriceCents,
        dieselCategoryId,
      }),
    [trips, expenses.data, fuelDefaults, dieselCategoryId]
  )

  /*
   * Reserva de manutenção: igual ao diesel estimado, provisão e não dinheiro.
   * O gasto real de oficina é o que ele lança quando o caminhão vai lá; somar
   * a reserva às despesas contaria a manutenção duas vezes.
   */
  const [withReserve, setWithReserve] = useState(false)
  const tripById = useMemo(() => new Map(trips.map((t) => [t.id, t])), [trips])
  const hasAnyReserve = useMemo(
    () => trips.some((t) => maintenanceReserveCents(t) !== null),
    [trips]
  )

  /*
   * Confere o diesel lançado contra o esperado, para as viagens que JÁ têm
   * diesel. É o outro lado da estimativa: junto, o interruptor passa a
   * completar o combustível em qualquer viagem, não só nas sem lançamento.
   */
  const fuelChecks = useMemo(
    () =>
      reconcileTripsFuel({
        trips,
        expenses: expenses.data ?? [],
        efficiency: fuelDefaults.efficiency,
        fleetKmPerLiter: fuelDefaults.fleetKmPerLiter,
        pricePerLiterCents: fuelDefaults.lastDieselPriceCents,
        dieselCategoryId,
      }),
    [trips, expenses.data, fuelDefaults, dieselCategoryId]
  )

  /** Numeros da linha: reais, ou com as provisões somadas quando ligadas. */
  const shown = (tripId: string) => {
    const real = profitability.get(tripId)
    if (!real) return undefined

    const fuelCents = withFuel
      ? fuelGapCents(fuelEstimates.get(tripId), fuelChecks.get(tripId))
      : 0
    const trip = tripById.get(tripId)
    const reserveCents = withReserve && trip ? (maintenanceReserveCents(trip) ?? 0) : 0
    const extra = fuelCents + reserveCents

    if (extra === 0) return { ...real, estimated: false }

    const expensesCents = real.expensesCents + extra
    const profitCents = real.revenueCents - expensesCents
    return {
      ...real,
      expensesCents,
      profitCents,
      marginPct:
        real.revenueCents > 0 ? (profitCents / real.revenueCents) * 100 : null,
      estimated: true,
    }
  }

  /** Só oferece o interruptor quando há consumo medido para sustentar a conta. */
  const canEstimate =
    fuelDefaults.lastDieselPriceCents !== null && fuelDefaults.fleetKmPerLiter !== null

  const vehicleName = useMemo(
    () => new Map((vehicles ?? []).map((v) => [v.id, v.name])),
    [vehicles]
  )
  const driverName = useMemo(
    () => new Map((drivers ?? []).map((d) => [d.id, d.name])),
    [drivers]
  )

  const rows = useMemo(
    () =>
      trips
        .filter((t) => !statusFilter || t.status === statusFilter)
        .filter((t) => !vehicleFilter || t.vehicleId === vehicleFilter),
    [trips, statusFilter, vehicleFilter]
  )

  const columns: Column<Trip>[] = [
    {
      key: 'code',
      header: 'Viagem',
      sortValue: (t) => t.code,
      render: (t) => (
        <Link
          to={`/viagens/${t.id}`}
          className="font-mono font-semibold text-ink hover:text-blue hover:underline"
        >
          {t.code}
        </Link>
      ),
    },
    {
      key: 'date',
      header: 'Data',
      sortValue: (t) => t.startDateKey,
      render: (t) => (
        <span className="tabular whitespace-nowrap">{formatDateKey(t.startDateKey)}</span>
      ),
    },
    {
      key: 'route',
      header: 'Rota',
      sortValue: (t) => t.name ?? t.destination ?? t.routeLabel,
      render: (t) =>
        t.name ? (
          <span className="font-medium text-ink">{t.name}</span>
        ) : t.origin || t.destination ? (
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="text-muted">{t.origin ?? '—'}</span>
            <ArrowRight className="size-3.5 shrink-0 text-muted" />
            <span className="font-medium text-ink">{t.destination ?? '—'}</span>
          </span>
        ) : (
          <span className="text-ink">{t.routeLabel ?? '—'}</span>
        ),
    },
    {
      key: 'vehicle',
      header: 'Veículo',
      hideBelow: 1300,
      render: (t) => (t.vehicleId ? (vehicleName.get(t.vehicleId) ?? '—') : '—'),
    },
    {
      key: 'driver',
      header: 'Motorista',
      hideBelow: 1300,
      render: (t) => (t.driverId ? (driverName.get(t.driverId) ?? '—') : '—'),
    },
    {
      key: 'km',
      header: 'KM',
      align: 'right',
      hideBelow: 900,
      sortValue: (t) => t.distanceKm,
      render: (t) => <span className="whitespace-nowrap">{formatKm(t.distanceKm)}</span>,
    },
    {
      key: 'tons',
      header: 'Ton.',
      align: 'right',
      hideBelow: 1100,
      sortValue: (t) => t.weightTons,
      render: (t) => <span className="whitespace-nowrap">{formatTons(t.weightTons)}</span>,
    },
    {
      key: 'revenue',
      header: 'Receita',
      align: 'right',
      hideBelow: 900,
      sortValue: (t) => profitability.get(t.id)?.revenueCents,
      render: (t) => formatCurrency(profitability.get(t.id)?.revenueCents),
    },
    {
      key: 'expenses',
      header: 'Gastos',
      align: 'right',
      hideBelow: 900,
      sortValue: (t) => shown(t.id)?.expensesCents,
      render: (t) => {
        const row = shown(t.id)
        // Dizer QUANTO foi somado, e se veio de estimativa ou de conferencia:
        // o valor muda ao ligar o interruptor e o usuario precisa do porque.
        const gap = withFuel
          ? fuelGapCents(fuelEstimates.get(t.id), fuelChecks.get(t.id))
          : 0
        const check = fuelChecks.get(t.id)
        const title =
          gap > 0
            ? fuelEstimates.has(t.id)
              ? `Inclui ${formatCurrency(gap)} de diesel estimado — a viagem não tem diesel lançado`
              : `Inclui ${formatCurrency(gap)} de diesel que faltaria: ${formatCurrency(check?.spentCents)} lançados de ${formatCurrency(check?.expectedCents)} esperados`
            : undefined
        return (
          <span title={title}>
            {row?.estimated && <span className="text-muted">~ </span>}
            {formatCurrency(row?.expensesCents)}
            {check?.divergent && withFuel && (
              <span className="ml-1 text-warning" title="Consumo medido e o desta viagem discordam">
                !
              </span>
            )}
          </span>
        )
      },
    },
    {
      key: 'profit',
      header: 'Lucro',
      align: 'right',
      sortValue: (t) => shown(t.id)?.profitCents,
      render: (t) => {
        const row = shown(t.id)
        const profit = row?.profitCents ?? null
        const partial = isProvisional(t)
        return (
          <span
            title={
              partial
                ? 'Parcial — a viagem não terminou, e os custos ainda estão entrando'
                : row?.estimated
                  ? 'Já descontado o diesel estimado'
                  : undefined
            }
            className={
              profit === null
                ? 'text-muted'
                : profit < 0
                  ? 'font-semibold text-danger'
                  : 'font-semibold text-emerald-600'
            }
          >
            {row?.estimated && <span className="font-normal text-muted">~ </span>}
            {formatCurrency(profit)}
            {partial && <span className="font-normal text-warning">*</span>}
          </span>
        )
      },
    },
    {
      key: 'margin',
      header: 'Margem',
      align: 'right',
      hideBelow: 900,
      sortValue: (t) => shown(t.id)?.marginPct,
      render: (t) => {
        const row = shown(t.id)
        // Sem receita nao ha margem, e o til antes do traco vira "~ —".
        const hasValue = row?.marginPct !== null && row?.marginPct !== undefined
        return (
          <span>
            {row?.estimated && hasValue && <span className="text-muted">~ </span>}
            {formatPercent(row?.marginPct)}
            {isProvisional(t) && hasValue && (
              <span className="text-warning">*</span>
            )}
          </span>
        )
      },
    },
    {
      key: 'status',
      header: 'Situação',
      sortValue: (t) => t.status,
      render: (t) => <StatusBadge status={t.status} />,
    },
  ]

  async function confirmDelete() {
    if (!deleting) return
    setDeleteError(null)
    try {
      await remove.mutateAsync(deleting.id)
      setDeleting(null)
    } catch (error) {
      setDeleteError(firestoreErrorMessage(error))
    }
  }

  return (
    <>
      <PageHeader
        title="Viagens"
        subtitle="Quanto cada viagem realmente deixou depois dos custos"
        actions={
          <>
            <PeriodSelect value={periodId} onChange={setPeriodId} />
            <button
              type="button"
              onClick={() => {
                setEditing(undefined)
                setFormOpen(true)
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              <Plus className="size-4" strokeWidth={3} />
              Nova viagem
            </button>
          </>
        }
      />

      {duplicateError && (
        <p className="mb-4 rounded-xl border border-danger/30 bg-red-50 px-4 py-3 text-sm text-danger">
          {duplicateError}
        </p>
      )}

      {duplicated && (
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-emerald-600/30 bg-emerald-50 px-4 py-3 text-sm">
          <span className="font-semibold text-emerald-700">
            {duplicated.code} criada em {formatDateKey(duplicated.dateKey)}
          </span>
          <span className="text-muted">{copySummary(duplicated)}</span>
          <Link
            to={`/viagens/${duplicated.id}`}
            className="font-semibold text-emerald-700 underline underline-offset-2"
          >
            Abrir
          </Link>
          <button
            type="button"
            aria-label="Fechar aviso"
            onClick={() => setDuplicated(null)}
            className="ml-auto grid size-7 place-items-center rounded-lg text-emerald-700 hover:bg-emerald-100"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      <DataTable
        rows={rows}
        columns={columns}
        getRowId={(t) => t.id}
        loading={isLoading || revenues.isLoading || expenses.isLoading}
        error={isError}
        onRetry={() => refetch()}
        search={{
          placeholder: 'Buscar nome, rota ou código...',
          getText: (t) =>
            `${t.code} ${t.name ?? ''} ${t.origin ?? ''} ${t.destination ?? ''} ${t.routeLabel ?? ''}`,
        }}
        toolbar={
          <>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as '' | TripStatus)}
              className={selectClass}
              aria-label="Situação"
            >
              <option value="">Todas as situações</option>
              {(Object.keys(TRIP_STATUS) as TripStatus[]).map((value) => (
                <option key={value} value={value}>
                  {TRIP_STATUS[value].label}
                </option>
              ))}
            </select>
            <select
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              className={selectClass}
              aria-label="Veículo"
            >
              <option value="">Todos os veículos</option>
              {(vehicles ?? []).map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.name}
                </option>
              ))}
            </select>

            {canEstimate && (
              <label
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium',
                  withFuel
                    ? 'border-primary bg-primary/10 text-primary-hover'
                    : 'border-line bg-surface text-ink hover:bg-background'
                )}
                title={`Rateia o diesel por km: ${formatKmPerLiter(fuelDefaults.fleetKmPerLiter)} a ${formatCurrency(fuelDefaults.lastDieselPriceCents)}/L`}
              >
                <input
                  type="checkbox"
                  checked={withFuel}
                  onChange={(e) => setWithFuel(e.target.checked)}
                  className="size-4 rounded border-line accent-primary"
                />
                <Fuel className="size-4" />
                Com diesel estimado
              </label>
            )}

            {hasAnyReserve && (
              <label
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium',
                  withReserve
                    ? 'border-primary bg-primary/10 text-primary-hover'
                    : 'border-line bg-surface text-ink hover:bg-background'
                )}
                title="Desconta o que foi separado por km para manutenção futura"
              >
                <input
                  type="checkbox"
                  checked={withReserve}
                  onChange={(e) => setWithReserve(e.target.checked)}
                  className="size-4 rounded border-line accent-primary"
                />
                <PiggyBank className="size-4" />
                Com reserva de m.
              </label>
            )}
          </>
        }
        empty={
          <EmptyState
            icon={Route}
            title="Nenhuma viagem neste período."
            description={`Nada entre ${formatDateKey(period.startDateKey)} e ${formatDateKey(period.endDateKey)}.`}
            action={
              <button
                type="button"
                onClick={() => {
                  setEditing(undefined)
                  setFormOpen(true)
                }}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                Cadastrar viagem
              </button>
            }
          />
        }
        // Sem botão de "abrir": o código da viagem na primeira coluna já é o
        // link para o detalhe.
        rowActions={(trip) => (
          <>
            <button
              type="button"
              aria-label={`Lançar receita ou despesa para ${trip.code}`}
              onClick={() => {
                setMoneyTrip(trip)
                setChooserOpen(true)
              }}
              className={iconButton}
            >
              <DollarSign className="size-4" />
            </button>
            {/* Um clique cria lançamento financeiro — desabilitar durante a
                gravação evita que o duplo clique gere duas viagens. */}
            <button
              type="button"
              aria-label={`Duplicar ${trip.code} para hoje`}
              title="Duplicar para hoje, com receitas e despesas"
              onClick={() => handleDuplicate(trip)}
              disabled={duplicate.isPending}
              className={`${iconButton} disabled:opacity-40`}
            >
              <Copy className="size-4" />
            </button>
            <button
              type="button"
              aria-label={`Editar ${trip.code}`}
              onClick={() => {
                setEditing(trip)
                setFormOpen(true)
              }}
              className={iconButton}
            >
              <Pencil className="size-4" />
            </button>
            <button
              type="button"
              aria-label={`Excluir ${trip.code}`}
              onClick={() => {
                setDeleteError(null)
                setDeleting(trip)
              }}
              className={`${iconButton} hover:text-danger`}
            >
              <Trash2 className="size-4" />
            </button>
          </>
        )}
      />

      {/* Asterisco sem legenda não explica nada. Só aparece quando há linha
          marcada, para não virar ruído fixo no rodapé. */}
      {rows.some(isProvisional) && (
        <p className="mt-3 text-xs text-muted">
          <span className="font-semibold text-warning">*</span> Parcial — a viagem
          ainda não terminou. O lucro considera a receita inteira, mas só os custos
          lançados até agora.
        </p>
      )}

      {/* Sem esta linha o "!" é símbolo sem significado na tela. */}
      {withFuel && rows.some((t) => fuelChecks.get(t.id)?.divergent) && (
        <p className="mt-1.5 text-xs text-muted">
          <span className="font-semibold text-warning">!</span> O diesel lançado na
          viagem indica um consumo bem diferente do medido nos abastecimentos. Ou
          faltam abastecimentos, ou algum odômetro foi digitado errado — abra a viagem
          para ver os dois números.
        </p>
      )}

      <TripFormModal
        open={formOpen}
        trip={editing}
        existingTrips={trips}
        onClose={() => setFormOpen(false)}
      />

      <Modal
        open={chooserOpen}
        onClose={() => setChooserOpen(false)}
        title={`Lançar para ${moneyTrip?.code}`}
        description="Escolha o tipo de lançamento."
        size="sm"
      >
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setChooserOpen(false)
              setEntryType('revenue')
            }}
            className="flex flex-col items-center gap-2 rounded-xl border border-line px-4 py-5 text-sm font-semibold text-ink hover:border-emerald-600 hover:bg-emerald-50"
          >
            <TrendingUp className="size-5 text-emerald-600" />
            Receita
          </button>
          <button
            type="button"
            onClick={() => {
              setChooserOpen(false)
              setEntryType('expense')
            }}
            className="flex flex-col items-center gap-2 rounded-xl border border-line px-4 py-5 text-sm font-semibold text-ink hover:border-danger hover:bg-red-50"
          >
            <TrendingDown className="size-5 text-danger" />
            Despesa
          </button>
        </div>
      </Modal>

      <RevenueFormModal
        open={entryType === 'revenue'}
        defaultTripId={moneyTrip?.id}
        onClose={() => {
          setEntryType(null)
          setMoneyTrip(null)
        }}
      />

      <ExpenseFormModal
        open={entryType === 'expense'}
        defaultTripId={moneyTrip?.id}
        onClose={() => {
          setEntryType(null)
          setMoneyTrip(null)
        }}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        loading={remove.isPending}
        title="Excluir viagem"
        message={
          deleteError ??
          `Excluir a viagem ${deleting?.code}? As receitas e despesas lançadas nela continuam existindo e seguem contando no lucro do período — só deixam de ter viagem. Para tirar da operação sem mexer no financeiro, marque como cancelada.`
        }
      />
    </>
  )
}
