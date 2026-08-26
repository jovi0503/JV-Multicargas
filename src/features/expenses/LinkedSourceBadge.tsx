import { CalendarClock, Fuel, Wrench } from 'lucide-react'
import { Link } from 'react-router'
import type { Expense } from '@/types'

const SOURCE = {
  fuelLogs: { label: 'Abastecimento', to: '/abastecimentos', icon: Fuel },
  maintenanceRecords: { label: 'Manutenção', to: '/manutencoes', icon: Wrench },
  recurringExpenses: { label: 'Despesa fixa', to: '/despesas-fixas', icon: CalendarClock },
} as const

/**
 * Despesa que nasceu de outro registro nao se edita nem se exclui por aqui:
 * editar seria sobrescrito na proxima gravacao da origem, e excluir deixaria
 * o abastecimento apontando para uma despesa que nao existe mais. O caminho e
 * ir ate a origem — este link e o atalho.
 */
export function LinkedSourceBadge({ expense }: { expense: Expense }) {
  const source = expense.sourceCollection ? SOURCE[expense.sourceCollection] : undefined
  if (!source) return null

  const Icon = source.icon
  return (
    <Link
      to={source.to}
      title={`Editar no registro de ${source.label.toLowerCase()}`}
      className="inline-flex items-center gap-1.5 rounded-md bg-background px-2 py-0.5 text-xs font-medium text-muted hover:text-ink"
    >
      <Icon className="size-3" />
      {source.label}
    </Link>
  )
}
