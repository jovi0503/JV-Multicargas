import type { ReactNode } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { cn } from '@/lib/cn'
import { REVENUE_STATUS, TRIP_STATUS } from '@/constants/status'
import { formatDelta } from '@/lib/format'
import type { RevenueStatus, TripStatus } from '@/types'

export function StatusBadge({
  status,
  kind = 'trip',
}: {
  status: TripStatus | RevenueStatus
  kind?: 'trip' | 'revenue'
}) {
  const map = kind === 'trip' ? TRIP_STATUS : REVENUE_STATUS
  const entry = (map as Record<string, { label: string; className: string }>)[status]
  if (!entry) return null

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
        entry.className
      )}
    >
      <span className="size-1.5 rounded-full bg-current opacity-70" />
      {entry.label}
    </span>
  )
}

/** Variacao vs periodo anterior. null vira "—", nunca NaN (§27). */
export function DeltaBadge({
  pct,
  onDark = false,
}: {
  pct: number | null
  onDark?: boolean
}) {
  if (pct === null || !Number.isFinite(pct)) {
    return <span className="text-xs text-muted">—</span>
  }

  const up = pct >= 0
  const Icon = up ? ArrowUp : ArrowDown

  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-semibold',
        onDark
          ? up
            ? 'bg-emerald-400/15 text-emerald-300'
            : 'bg-red-400/15 text-red-300'
          : up
            ? 'bg-emerald-50 text-emerald-700'
            : 'bg-red-50 text-red-600'
      )}
    >
      <Icon className="size-3" strokeWidth={2.5} />
      {formatDelta(pct)}
    </span>
  )
}

/** Verde para lucro, vermelho para prejuizo (§4). */
export function ProfitText({
  cents,
  children,
  className,
}: {
  cents: number | null
  children: ReactNode
  className?: string
}) {
  const negative = cents !== null && cents < 0
  return (
    <span
      className={cn(
        'tabular font-semibold',
        negative ? 'text-danger' : 'text-emerald-600',
        className
      )}
    >
      {children}
    </span>
  )
}
