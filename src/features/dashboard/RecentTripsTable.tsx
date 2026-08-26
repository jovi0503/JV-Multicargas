import { ArrowRight, Ellipsis, Search } from 'lucide-react'
import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { StatusBadge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/states'
import { cn } from '@/lib/cn'
import { formatCurrency, formatDateKey, formatKm } from '@/lib/format'
import type { TripProfitability } from '@/services/financial/tripCalculations'
import type { Trip } from '@/types'

export type TripRow = {
  trip: Trip
  vehicleName?: string
  driverName?: string
  clientName?: string
  result?: TripProfitability
}

const th = 'px-4 py-2.5 text-left font-mono text-[11px] font-bold tracking-wider text-muted uppercase'
const td = 'px-4 py-3 text-sm text-ink'

export function RecentTripsTable({ rows }: { rows: TripRow[] }) {
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <h3 className="text-lg font-bold text-ink">Viagens recentes</h3>
        <div className="flex items-center gap-2">
          <label className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              placeholder="Buscar viagem..."
              className="w-48 rounded-lg border border-line bg-background py-1.5 pr-3 pl-9 text-sm outline-none placeholder:text-muted focus:border-blue focus:bg-surface"
            />
          </label>
          <Link
            to="/viagens"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-ink hover:bg-background"
          >
            Ver todas
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="Nenhuma viagem no período."
          description="Cadastre uma viagem para acompanhar a rentabilidade dela."
          action={
            <Link
              to="/viagens/nova"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Nova viagem
            </Link>
          }
        />
      ) : (
        <div className="overflow-x-auto border-t border-line">
          <table className="w-full min-w-[880px] border-collapse">
            <thead className="bg-background/60">
              <tr>
                <th className={th}>Viagem</th>
                <th className={th}>Data</th>
                <th className={th}>Rota</th>
                <th className={cn(th, 'hidden lg:table-cell')}>Veículo</th>
                <th className={cn(th, 'hidden xl:table-cell')}>Motorista</th>
                <th className={cn(th, 'text-right')}>KM</th>
                <th className={cn(th, 'text-right')}>Receita</th>
                <th className={cn(th, 'text-right')}>Custo</th>
                <th className={cn(th, 'text-right')}>Lucro</th>
                <th className={th}>Status</th>
                <th className={cn(th, 'text-right')}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ trip, vehicleName, driverName, result }) => {
                const profit = result?.profitCents ?? null
                return (
                  <tr key={trip.id} className="border-t border-line hover:bg-background/50">
                    <td className={cn(td, 'font-mono font-semibold')}>{trip.code}</td>
                    <td className={cn(td, 'tabular whitespace-nowrap text-muted')}>
                      {formatDateKey(trip.startDateKey)}
                    </td>
                    <td className={td}>
                      <span className="flex items-center gap-1.5 whitespace-nowrap">
                        <span>{trip.origin}</span>
                        <ArrowRight className="size-3.5 shrink-0 text-muted" />
                        <span className="font-medium">{trip.destination}</span>
                      </span>
                    </td>
                    <td className={cn(td, 'hidden text-muted lg:table-cell')}>
                      {vehicleName ?? '—'}
                    </td>
                    <td className={cn(td, 'hidden text-muted xl:table-cell')}>
                      {driverName ?? '—'}
                    </td>
                    <td className={cn(td, 'tabular text-right text-muted')}>
                      {formatKm(trip.distanceKm)}
                    </td>
                    <td className={cn(td, 'tabular text-right')}>
                      {formatCurrency(result?.revenueCents)}
                    </td>
                    <td className={cn(td, 'tabular text-right')}>
                      {formatCurrency(result?.expensesCents)}
                    </td>
                    <td
                      className={cn(
                        td,
                        'tabular text-right font-semibold',
                        profit === null
                          ? 'text-muted'
                          : profit < 0
                            ? 'text-danger'
                            : 'text-emerald-600'
                      )}
                    >
                      {formatCurrency(profit)}
                    </td>
                    <td className={td}>
                      <StatusBadge status={trip.status} />
                    </td>
                    <td className={cn(td, 'text-right')}>
                      <Link
                        to={`/viagens/${trip.id}`}
                        aria-label={`Abrir viagem ${trip.code}`}
                        className="inline-grid size-8 place-items-center rounded-lg text-muted hover:bg-background hover:text-ink"
                      >
                        <Ellipsis className="size-4" />
                      </Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
