import type { ReactNode } from 'react'
import { ArrowRight, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { DeltaBadge } from './Badge'

export type StatCardProps = {
  icon: LucideIcon
  title: string
  subtitle?: string
  value: string
  /** null => "—" (§27) */
  delta?: number | null
  deltaLabel?: string
  footer?: { label: string; to: string }
  /** Card de maior destaque do painel, em navy (§8/§66) */
  hero?: boolean
  /** Prejuizo pinta o valor de vermelho (§8) */
  negative?: boolean
  children?: ReactNode
}

export function StatCard({
  icon: Icon,
  title,
  subtitle,
  value,
  delta,
  deltaLabel,
  footer,
  hero = false,
  negative = false,
  children,
}: StatCardProps) {
  return (
    <div
      className={cn(
        'flex flex-col rounded-2xl border p-5',
        hero
          ? 'border-navy bg-navy text-white shadow-[0_8px_24px_rgba(7,43,83,0.18)]'
          : 'border-line bg-surface shadow-[0_1px_2px_rgba(16,24,40,0.04)]'
      )}
    >
      <div className="flex items-center gap-3">
        <span
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-lg',
            hero ? 'bg-white/10 text-primary' : 'bg-background text-muted'
          )}
        >
          <Icon className="size-[18px]" strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <p
            className={cn(
              'truncate font-mono text-[13px] font-bold tracking-wide',
              hero ? 'text-white/70' : 'text-muted'
            )}
          >
            {title}
          </p>
          {subtitle && (
            <p className={cn('truncate text-xs', hero ? 'text-white/50' : 'text-muted')}>
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {/*
        Card comum e 1/6 da largura util: "R$ 54.319,00" a 30px encosta na
        borda. O card de destaque tem o dobro do espaco e mantem o tamanho
        cheio do §63; os outros descem para 24px, que cabe com folga.
      */}
      <p
        className={cn(
          'tabular mt-4 leading-none font-bold whitespace-nowrap',
          hero ? 'text-[30px] text-white' : 'text-2xl',
          !hero && (negative ? 'text-danger' : 'text-ink')
        )}
      >
        {value}
      </p>

      {(delta !== undefined || deltaLabel) && (
        <div className="mt-2.5 flex items-center gap-2">
          {delta !== undefined && <DeltaBadge pct={delta} onDark={hero} />}
          {deltaLabel && (
            <span className={cn('text-xs', hero ? 'text-white/60' : 'text-muted')}>
              {deltaLabel}
            </span>
          )}
        </div>
      )}

      {children && <div className="mt-3">{children}</div>}

      {footer && (
        <>
          <div className={cn('mt-4 h-px', hero ? 'bg-white/10' : 'bg-line')} />
          <Link
            to={footer.to}
            className={cn(
              'mt-3 inline-flex items-center gap-1.5 text-sm font-semibold transition-colors',
              hero ? 'text-primary hover:text-primary-hover' : 'text-blue hover:underline'
            )}
          >
            {footer.label}
            <ArrowRight className="size-4" strokeWidth={2.5} />
          </Link>
        </>
      )}
    </div>
  )
}

/** Linha compacta rotulo/valor — usada nos cards de rentabilidade (§10). */
export function MetricRow({
  label,
  value,
  emphasis = false,
}: {
  label: string
  value: string
  emphasis?: boolean
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <span className="text-sm text-muted">{label}</span>
      <span
        className={cn(
          'tabular text-sm font-semibold',
          emphasis ? 'text-ink' : 'text-ink/80'
        )}
      >
        {value}
      </span>
    </div>
  )
}
