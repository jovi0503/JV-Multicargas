import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/states'
import { formatCurrency, formatPercent } from '@/lib/format'
import type { CostSlice } from '@/services/financial/financialCalculations'

/**
 * "Onde estou gastando?" (§67) — ranking de categorias.
 *
 * Barras ordenadas em vez do donut do §9 (que aceita "donut ou barras"):
 * com 10+ categorias o donut so e legivel se cada fatia tiver cor propria, e
 * uma paleta categorica de 10 nao passa no teste de separacao para daltonismo.
 * Aqui o nome fica em cima da barra — a identidade nunca depende da cor.
 */
export function CostDistributionChart({ slices }: { slices: CostSlice[] }) {
  const top = slices.slice(0, 7)
  const rest = slices.slice(7)

  const restTotal = rest.reduce((acc, s) => acc + s.totalCents, 0)
  const restPercent = rest.reduce((acc, s) => acc + (s.percent ?? 0), 0)

  const rows = [
    ...top,
    ...(rest.length
      ? [
          {
            categoryId: '__outros',
            name: `Outras ${rest.length} categorias`,
            kind: 'extra' as const,
            totalCents: restTotal,
            percent: restPercent,
          },
        ]
      : []),
  ]

  const max = rows[0]?.totalCents ?? 0

  return (
    <Card className="flex h-full flex-col">
      <CardHeader title="Distribuição de custos" subtitle="Para onde o dinheiro foi" />

      {rows.length === 0 ? (
        <EmptyState
          title="Nenhuma despesa no período."
          description="Registre uma despesa para ver o ranking de custos."
        />
      ) : (
        <ul className="space-y-3 px-5 py-5">
          {rows.map((row) => (
            <li key={row.categoryId}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-sm font-medium text-ink">{row.name}</span>
                <span className="tabular shrink-0 text-sm text-muted">
                  {formatCurrency(row.totalCents)}
                  <span className="ml-2 font-semibold text-ink">
                    {formatPercent(row.percent)}
                  </span>
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-background">
                <div
                  className="h-full rounded-full bg-chart-cost"
                  style={{ width: `${max ? (row.totalCents / max) * 100 : 0}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
