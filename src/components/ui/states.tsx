import type { ReactNode } from 'react'
import { CircleAlert, Inbox, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

/** §69 — estado vazio sempre sugere a proxima acao. */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn('flex flex-col items-center px-6 py-12 text-center', className)}
    >
      <span className="grid size-11 place-items-center rounded-full bg-background text-muted">
        <Icon className="size-5" />
      </span>
      <p className="mt-3 text-sm font-semibold text-ink">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/** §71 — nunca vazar mensagem tecnica do Firebase. */
export function ErrorState({
  title = 'Não foi possível carregar os dados.',
  description = 'Tente novamente em alguns instantes.',
  onRetry,
}: {
  title?: string
  description?: string
  onRetry?: () => void
}) {
  return (
    <EmptyState
      icon={CircleAlert}
      title={title}
      description={description}
      action={
        onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Tentar novamente
          </button>
        )
      }
    />
  )
}

/** §70 — skeleton, sem travar a tela inteira. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-line/60', className)} />
}
