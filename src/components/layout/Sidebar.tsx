import { useState } from 'react'
import {
  CircleHelp,
  Fuel,
  LogOut,
  Plus,
  Route,
  TrendingDown,
  TrendingUp,
  Truck,
  UserRound,
  Wrench,
} from 'lucide-react'
import { NavLink } from 'react-router'
import { cn } from '@/lib/cn'
import { BRAND } from '@/constants/brand'
import { useWorkspace } from '@/features/workspace/useWorkspace'
import { NAV_GROUPS } from './navigation'

/**
 * §24 — lançar em poucos segundos. `?novo=1` faz a tela de destino já abrir
 * o formulário, então é um clique só.
 */
const LAUNCH_OPTIONS = [
  { label: 'Viagem', to: '/viagens?novo=1', icon: Route },
  { label: 'Receita', to: '/receitas?novo=1', icon: TrendingUp },
  { label: 'Despesa', to: '/despesas?novo=1', icon: TrendingDown },
  { label: 'Abastecimento', to: '/abastecimentos?novo=1', icon: Fuel },
  { label: 'Manutenção', to: '/manutencoes?novo=1', icon: Wrench },
]

const itemClasses = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
    isActive
      ? 'bg-primary font-semibold text-white'
      : 'text-white/65 hover:bg-sidebar-hover hover:text-white'
  )

export function Sidebar({
  onNavigate,
  onSignOut,
}: {
  onNavigate?: () => void
  onSignOut?: () => void
}) {
  const [launchOpen, setLaunchOpen] = useState(false)
  // Empresa da sessao. Com um socio por workspace, o nome fixo mostraria a
  // marca de um na tela do outro (§104).
  const { name: company } = useWorkspace()

  return (
    <div className="flex h-full w-[260px] flex-col bg-sidebar">
      {/* Marca */}
      <div className="flex items-center gap-3 px-5 pt-5 pb-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary">
          <Truck className="size-5 text-white" strokeWidth={2.2} />
        </span>
        <div className="min-w-0">
          <p
            title={company}
            className="truncate text-[15px] leading-tight font-bold text-white"
          >
            {company}
          </p>
          <p className="truncate font-mono text-[10px] tracking-widest text-white/40 uppercase">
            {BRAND.tagline}
          </p>
        </div>
      </div>

      <div className="relative px-4 pb-4">
        <button
          type="button"
          onClick={() => setLaunchOpen((open) => !open)}
          aria-expanded={launchOpen}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
        >
          <Plus className="size-4" strokeWidth={3} />
          Novo Lançamento
        </button>

        {launchOpen && (
          <>
            <button
              type="button"
              aria-label="Fechar menu de lançamento"
              onClick={() => setLaunchOpen(false)}
              className="fixed inset-0 z-10 cursor-default"
            />
            <div className="absolute right-4 left-4 z-20 mt-1 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-lg">
              {LAUNCH_OPTIONS.map((option) => (
                <NavLink
                  key={option.to}
                  to={option.to}
                  onClick={() => {
                    setLaunchOpen(false)
                    onNavigate?.()
                  }}
                  className="flex items-center gap-2.5 px-3 py-2 text-sm text-ink hover:bg-background"
                >
                  <option.icon className="size-4 text-muted" />
                  {option.label}
                </NavLink>
              ))}
            </div>
          </>
        )}
      </div>

      <nav className="sidebar-scroll flex-1 overflow-y-auto px-4 pb-4">
        {NAV_GROUPS.map((group) => (
          // mb-4/mb-1 em vez de mb-5/mb-1.5: com 14 itens o menu passava 7px
          // da tela de 1000px e o scroll aparecia por quase nada. Os 24px que
          // isto economiza fazem caber sem apertar o alvo de clique.
          <div key={group.label} className="mb-4">
            <p className="mb-1 px-3 font-mono text-[10px] font-bold tracking-widest text-white/30 uppercase">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={itemClasses}
                  >
                    <item.icon className="size-[18px] shrink-0" strokeWidth={2} />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/8 px-4 py-3">
        <ul className="space-y-0.5">
          <li>
            <NavLink to="/ajuda" onClick={onNavigate} className={itemClasses}>
              <CircleHelp className="size-[18px]" strokeWidth={2} />
              Ajuda
            </NavLink>
          </li>
          <li>
            <NavLink
              to="/configuracoes/perfil"
              onClick={onNavigate}
              className={itemClasses}
            >
              <UserRound className="size-[18px]" strokeWidth={2} />
              Perfil
            </NavLink>
          </li>
          <li>
            <button
              type="button"
              onClick={onSignOut}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/65 transition-colors hover:bg-sidebar-hover hover:text-white"
            >
              <LogOut className="size-[18px]" strokeWidth={2} />
              Sair
            </button>
          </li>
        </ul>
      </div>
    </div>
  )
}
