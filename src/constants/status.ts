/** Rotulos e cores de status, em um lugar so — badge, filtro e formulario usam os mesmos. */
import type { RevenueStatus, TripStatus } from '@/types'

export const TRIP_STATUS: Record<TripStatus, { label: string; className: string }> = {
  planned: { label: 'Planejada', className: 'bg-slate-100 text-slate-600' },
  in_progress: { label: 'Em andamento', className: 'bg-amber-50 text-amber-700' },
  completed: { label: 'Concluída', className: 'bg-emerald-50 text-emerald-700' },
  day_off: { label: 'Folga', className: 'bg-sky-50 text-sky-700' },
  canceled: { label: 'Cancelada', className: 'bg-red-50 text-red-600' },
}

export const REVENUE_STATUS: Record<RevenueStatus, { label: string; className: string }> = {
  pending: { label: 'Pendente', className: 'bg-amber-50 text-amber-700' },
  received: { label: 'Recebida', className: 'bg-emerald-50 text-emerald-700' },
  overdue: { label: 'Atrasada', className: 'bg-red-50 text-red-600' },
  canceled: { label: 'Cancelada', className: 'bg-slate-100 text-slate-500' },
}
