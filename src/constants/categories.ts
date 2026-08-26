/** Categorias padrao criadas em todo workspace novo — §17. */
import type { ExpenseCategoryKind } from '@/types'

export type CategorySeed = {
  slug: string
  name: string
  kind: ExpenseCategoryKind
  icon: string
  color: string
}

export const DEFAULT_CATEGORIES: CategorySeed[] = [
  { slug: 'diesel', name: 'Diesel', kind: 'operational', icon: 'Fuel', color: '#F97316' },
  { slug: 'pedagio', name: 'Pedágio', kind: 'operational', icon: 'TicketCheck', color: '#2563EB' },
  { slug: 'motorista', name: 'Motorista', kind: 'operational', icon: 'UserRound', color: '#22C55E' },
  { slug: 'manutencao', name: 'Manutenção', kind: 'operational', icon: 'Wrench', color: '#EF4444' },
  { slug: 'pneus', name: 'Pneus', kind: 'operational', icon: 'CircleDot', color: '#8B5CF6' },
  { slug: 'alimentacao', name: 'Alimentação', kind: 'operational', icon: 'UtensilsCrossed', color: '#F59E0B' },
  { slug: 'estacionamento', name: 'Estacionamento', kind: 'operational', icon: 'ParkingCircle', color: '#64748B' },
  { slug: 'hospedagem', name: 'Hospedagem', kind: 'operational', icon: 'BedDouble', color: '#EC4899' },
  { slug: 'financiamento', name: 'Financiamento', kind: 'fixed', icon: 'Landmark', color: '#0EA5E9' },
  { slug: 'seguro', name: 'Seguro', kind: 'fixed', icon: 'ShieldCheck', color: '#14B8A6' },
  { slug: 'ipva', name: 'IPVA / Licenciamento', kind: 'fixed', icon: 'FileBadge', color: '#A855F7' },
  { slug: 'ferramentas', name: 'Ferramentas', kind: 'extra', icon: 'Hammer', color: '#84CC16' },
  { slug: 'multas', name: 'Multas', kind: 'extra', icon: 'TriangleAlert', color: '#DC2626' },
  { slug: 'impostos', name: 'Impostos', kind: 'extra', icon: 'Receipt', color: '#6366F1' },
  { slug: 'outros', name: 'Outros', kind: 'extra', icon: 'Ellipsis', color: '#94A3B8' },
]

export const KIND_LABEL: Record<ExpenseCategoryKind, string> = {
  operational: 'Operacional',
  fixed: 'Fixa',
  extra: 'Extra',
}
