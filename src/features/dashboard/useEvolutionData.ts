import { useMemo } from 'react'
import { calculateFinancialSummary } from '@/services/financial/financialCalculations'
import { MONTH_SHORT, monthPeriod } from '@/lib/date'
import { useCategories } from '@/features/categories/useCategories'
import { useExpenses } from '@/features/expenses/useExpenses'
import { useRevenues } from '@/features/revenues/useRevenues'

export type EvolutionMode = 'monthly' | 'quarterly' | 'yearly'

type Bucket = { label: string; startDateKey: string; endDateKey: string }

const pad = (n: number) => String(n).padStart(2, '0')

function buildBuckets(mode: EvolutionMode): Bucket[] {
  const now = new Date()

  if (mode === 'monthly') {
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1)
      return {
        label: MONTH_SHORT[d.getMonth()],
        ...monthPeriod(d.getFullYear(), d.getMonth() + 1),
      }
    })
  }

  if (mode === 'quarterly') {
    return Array.from({ length: 4 }, (_, i) => {
      const end = new Date(now.getFullYear(), now.getMonth() - (3 - i) * 3, 1)
      const quarter = Math.floor(end.getMonth() / 3)
      const firstMonth = quarter * 3 + 1
      const last = monthPeriod(end.getFullYear(), firstMonth + 2)
      return {
        label: `T${quarter + 1}/${String(end.getFullYear()).slice(2)}`,
        startDateKey: `${end.getFullYear()}-${pad(firstMonth)}-01`,
        endDateKey: last.endDateKey,
      }
    })
  }

  return Array.from({ length: 3 }, (_, i) => {
    const year = now.getFullYear() - (2 - i)
    return {
      label: String(year),
      startDateKey: `${year}-01-01`,
      endDateKey: `${year}-12-31`,
    }
  })
}

export type EvolutionPoint = {
  label: string
  receita: number
  gastos: number
  lucro: number
}

/**
 * Serie do grafico de evolucao — consulta propria, separada do resto do painel.
 *
 * O intervalo depende do modo: 6 meses, 4 trimestres ou 3 anos. Buscar sempre
 * o maior deles encareceria a tela toda para quem so olha o mensal, entao a
 * consulta acompanha o modo selecionado e o TanStack Query cacheia cada um.
 *
 * Quando o volume crescer, e aqui que entra `monthlySummaries` (§48): a serie
 * vira uma leitura por balde em vez de varrer os lancamentos.
 */
export function useEvolutionData(mode: EvolutionMode, vehicleId?: string) {
  const buckets = useMemo(() => buildBuckets(mode), [mode])

  const range = useMemo(
    () => ({
      startDateKey: buckets[0].startDateKey,
      endDateKey: buckets[buckets.length - 1].endDateKey,
    }),
    [buckets]
  )

  const revenues = useRevenues(range)
  const expenses = useExpenses(range)
  const categories = useCategories()

  const data = useMemo<EvolutionPoint[]>(() => {
    const source = {
      revenues: revenues.data ?? [],
      expenses: expenses.data ?? [],
      categories: categories.data ?? [],
      // O grafico so mostra dinheiro; km e horas vem das viagens e nao entram
      // em nenhuma das tres series, entao nao vale a consulta.
      trips: [],
    }

    return buckets.map((bucket) => {
      const summary = calculateFinancialSummary({
        ...source,
        period: {
          startDateKey: bucket.startDateKey,
          endDateKey: bucket.endDateKey,
          vehicleId,
        },
      })
      return {
        label: bucket.label,
        receita: summary.revenueCents / 100,
        gastos: summary.totalExpensesCents / 100,
        lucro: summary.profitCents / 100,
      }
    })
  }, [buckets, revenues.data, expenses.data, categories.data, vehicleId])

  return {
    data,
    isLoading: revenues.isLoading || expenses.isLoading,
    isError: revenues.isError || expenses.isError,
  }
}
