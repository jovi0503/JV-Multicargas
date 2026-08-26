/** Navegacao da sidebar — §5. */
import {
  Building2,
  Calculator,
  CalendarClock,
  ChartColumnIncreasing,
  Fuel,
  LayoutDashboard,
  ReceiptText,
  Route,
  Settings,
  Tags,
  TrendingDown,
  TrendingUp,
  Truck,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

export type NavItem = {
  label: string
  to: string
  icon: LucideIcon
  /** Rota pai de outras: so fica ativa no match exato */
  end?: boolean
}

export type NavGroup = {
  label: string
  items: NavItem[]
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Operação',
    items: [
      { label: 'Painel', to: '/painel', icon: LayoutDashboard },
      { label: 'Viagens', to: '/viagens', icon: Route },
      { label: 'Veículos', to: '/veiculos', icon: Truck },
      { label: 'Motoristas', to: '/motoristas', icon: Users },
    ],
  },
  {
    label: 'Financeiro',
    items: [
      { label: 'Receitas', to: '/receitas', icon: TrendingUp },
      { label: 'Despesas', to: '/despesas', icon: TrendingDown },
      { label: 'Despesas fixas', to: '/despesas-fixas', icon: CalendarClock },
      { label: 'Extrato', to: '/extrato', icon: ReceiptText },
      { label: 'Abastecimentos', to: '/abastecimentos', icon: Fuel },
      { label: 'Manutenções', to: '/manutencoes', icon: Wrench },
    ],
  },
  {
    label: 'Gestão',
    items: [
      { label: 'Clientes', to: '/clientes', icon: Building2 },
      { label: 'Relatórios', to: '/relatorios', icon: ChartColumnIncreasing },
      { label: 'Calculadora de Frete', to: '/calculadora-frete', icon: Calculator },
    ],
  },
  {
    label: 'Sistema',
    items: [
      { label: 'Categorias', to: '/configuracoes/categorias', icon: Tags },
      { label: 'Configurações', to: '/configuracoes', icon: Settings, end: true },
    ],
  },
]

/** Rota -> titulo, para o breadcrumb da topbar (§6). */
export const ROUTE_TITLES: Record<string, string> = Object.fromEntries(
  NAV_GROUPS.flatMap((group) => group.items.map((item) => [item.to, item.label]))
)
