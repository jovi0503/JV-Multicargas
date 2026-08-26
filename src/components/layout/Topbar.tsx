import { Bell, ChevronRight, Menu, Search } from 'lucide-react'
import { useLocation } from 'react-router'
import { initialsOf } from '@/constants/brand'
import { useWorkspace } from '@/features/workspace/useWorkspace'
import { ROUTE_TITLES } from './navigation'

/** §6 — breadcrumb + busca + notificacoes + perfil. */
export function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { pathname } = useLocation()
  // Nome da empresa da sessao, nao um nome fixo: cada socio tem a sua (§104).
  const { name: company } = useWorkspace()

  // Casa a rota mais especifica: /viagens/nova cai em "Viagens".
  const match = Object.keys(ROUTE_TITLES)
    .filter((route) => pathname === route || pathname.startsWith(`${route}/`))
    .sort((a, b) => b.length - a.length)[0]

  const current = match ? ROUTE_TITLES[match] : 'Painel'

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-line bg-surface px-4 lg:px-7">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Abrir menu"
        className="grid size-9 place-items-center rounded-lg text-muted hover:bg-background lg:hidden"
      >
        <Menu className="size-5" />
      </button>

      <nav aria-label="Trilha" className="hidden items-center gap-1.5 text-sm sm:flex">
        <span className="text-muted">{company}</span>
        <ChevronRight className="size-4 text-muted/60" />
        <span className="font-semibold text-ink">{current}</span>
      </nav>

      <div className="ml-auto flex items-center gap-2">
        {/* §58 — busca global fica para depois; o campo ja reserva o lugar. */}
        <label className="relative hidden md:block">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            placeholder="Buscar viagem, cliente, placa..."
            className="w-64 rounded-lg border border-line bg-background py-2 pr-3 pl-9 text-sm outline-none placeholder:text-muted focus:border-blue focus:bg-surface"
          />
        </label>

        <button
          type="button"
          aria-label="Notificações"
          className="relative grid size-9 place-items-center rounded-lg text-muted hover:bg-background"
        >
          <Bell className="size-[18px]" />
          <span className="absolute top-2 right-2 size-1.5 rounded-full bg-primary" />
        </button>

        <span
          title={company}
          className="grid size-9 place-items-center rounded-full bg-navy text-xs font-bold text-white"
        >
          {initialsOf(company)}
        </span>
      </div>
    </header>
  )
}
