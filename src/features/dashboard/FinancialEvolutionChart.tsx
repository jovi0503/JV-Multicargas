import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card, CardHeader } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { Skeleton } from '@/components/ui/states'
import { ErrorState } from '@/components/ui/states'
import { formatCurrency } from '@/lib/format'
import type { EvolutionMode, EvolutionPoint } from './useEvolutionData'

const MODES: { id: EvolutionMode; label: string }[] = [
  { id: 'monthly', label: 'Mensal' },
  { id: 'quarterly', label: 'Trimestral' },
  { id: 'yearly', label: 'Anual' },
]

const SERIES = {
  receita: { label: 'Receita', color: 'var(--color-chart-revenue)' },
  gastos: { label: 'Gastos', color: 'var(--color-chart-expense)' },
  lucro: { label: 'Lucro', color: 'var(--color-chart-profit)' },
} as const

type TooltipEntry = { dataKey?: string | number; value?: number }

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: TooltipEntry[]
  label?: string
}) {
  if (!active || !payload?.length) return null

  return (
    <div className="rounded-xl border border-line bg-surface p-3 shadow-lg">
      <p className="mb-2 font-mono text-xs font-bold tracking-wide text-muted uppercase">
        {label}
      </p>
      <ul className="space-y-1">
        {payload.map((entry) => {
          const key = String(entry.dataKey) as keyof typeof SERIES
          const series = SERIES[key]
          if (!series) return null
          return (
            <li key={key} className="flex items-center gap-2 text-sm">
              <span
                className="size-2 rounded-full"
                style={{ background: series.color }}
              />
              <span className="text-muted">{series.label}</span>
              <span className="tabular ml-auto font-semibold text-ink">
                {formatCurrency(Math.round((entry.value ?? 0) * 100))}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/**
 * "Meu lucro esta aumentando?" (§67).
 * Eixo unico: as tres series sao reais, entao dividem a mesma escala.
 */
export function FinancialEvolutionChart({
  data,
  mode,
  onModeChange,
  loading = false,
  error = false,
}: {
  data: EvolutionPoint[]
  mode: EvolutionMode
  onModeChange: (mode: EvolutionMode) => void
  loading?: boolean
  error?: boolean
}) {

  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        title="Evolução financeira"
        subtitle="Receita, gastos e lucro"
        action={
          <div className="flex rounded-lg bg-background p-0.5">
            {MODES.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => onModeChange(option.id)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                  mode === option.id
                    ? 'bg-surface text-ink shadow-sm'
                    : 'text-muted hover:text-ink'
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        }
      />

      {error ? (
        <ErrorState title="Não foi possível carregar a evolução." />
      ) : loading ? (
        <div className="px-5 py-5">
          <Skeleton className="h-[272px] w-full" />
        </div>
      ) : (
      <div className="px-2 pt-5 pb-3">
        <ResponsiveContainer width="100%" height={272}>
          <ComposedChart data={data} barGap={2} margin={{ top: 4, right: 12, bottom: 0, left: 4 }}>
            <CartesianGrid vertical={false} stroke="var(--color-line)" strokeOpacity={0.6} />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 12, fill: 'var(--color-muted)' }}
              dy={6}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              width={64}
              tick={{ fontSize: 12, fill: 'var(--color-muted)' }}
              // Sem "R$" e sem decimal: o rotulo completo quebrava em duas
              // linhas. A moeda ja esta no titulo do card e no tooltip.
              tickFormatter={(value: number) =>
                Math.abs(value) >= 1000 ? `${Math.round(value / 1000)} mil` : String(value)
              }
            />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--color-background)' }} />
            <Legend
              verticalAlign="top"
              // A esquerda a legenda cai em cima dos rotulos do eixo Y.
              align="right"
              height={28}
              iconType="circle"
              iconSize={8}
              formatter={(value: string) => (
                <span className="text-xs text-muted">
                  {SERIES[value as keyof typeof SERIES]?.label ?? value}
                </span>
              )}
            />
            <Bar dataKey="receita" fill={SERIES.receita.color} radius={[4, 4, 0, 0]} maxBarSize={26} />
            <Bar dataKey="gastos" fill={SERIES.gastos.color} radius={[4, 4, 0, 0]} maxBarSize={26} />
            <Line
              type="monotone"
              dataKey="lucro"
              stroke={SERIES.lucro.color}
              strokeWidth={2}
              dot={{ r: 4, strokeWidth: 2, fill: 'var(--color-surface)' }}
              activeDot={{ r: 5 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      )}
    </Card>
  )
}
