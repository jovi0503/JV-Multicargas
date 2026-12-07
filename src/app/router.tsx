import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { PlaceholderPage } from '@/components/PlaceholderPage'
import { LoginPage } from '@/features/auth/LoginPage'
import { ProtectedRoute } from '@/features/auth/ProtectedRoute'
import { CategoriesPage } from '@/features/categories/CategoriesPage'
import { ClientsPage } from '@/features/clients/ClientsPage'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { DriversPage } from '@/features/drivers/DriversPage'
import { ExpensesPage } from '@/features/expenses/ExpensesPage'
import { RecurringPage } from '@/features/recurring/RecurringPage'
import { FreightCalculatorPage } from '@/features/freight/FreightCalculatorPage'
import { FuelPage } from '@/features/fuel/FuelPage'
import { MaintenancePage } from '@/features/maintenance/MaintenancePage'
import { ReportsPage } from '@/features/reports/ReportsPage'
import { RevenuesPage } from '@/features/revenues/RevenuesPage'
import { StatementPage } from '@/features/statement/StatementPage'
import { TripDetailPage } from '@/features/trips/TripDetailPage'
import { TripsPage } from '@/features/trips/TripsPage'
import { VehiclesPage } from '@/features/vehicles/VehiclesPage'

/** Rotas da aplicacao. As telas ainda nao construidas usam PlaceholderPage. */
export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage mode="signin" />} />
        {/* /cadastro fica fora do ar enquanto o acesso for conta unica.
            A tela de signup continua pronta em LoginPage mode="signup". */}
        <Route path="/cadastro" element={<Navigate to="/login" replace />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route index element={<Navigate to="/painel" replace />} />
            <Route path="/painel" element={<DashboardPage />} />

            <Route path="/viagens" element={<TripsPage />} />
            {/* /viagens/nova e /editar existem como rota, mas o formulario e
                modal como o dos outros cadastros — a rota abre a lista com o
                modal ja aberto em vez de existir uma pagina so para ele. */}
            <Route path="/viagens/nova" element={<Navigate to="/viagens?novo=1" replace />} />
            <Route path="/viagens/:id" element={<TripDetailPage />} />
            <Route path="/viagens/:id/editar" element={<TripDetailPage />} />

            <Route path="/receitas" element={<RevenuesPage />} />
            <Route path="/despesas" element={<ExpensesPage />} />
            <Route path="/despesas-fixas" element={<RecurringPage />} />
            <Route path="/extrato" element={<StatementPage />} />

            <Route path="/abastecimentos" element={<FuelPage />} />
            <Route path="/manutencoes" element={<MaintenancePage />} />

            <Route path="/veiculos" element={<VehiclesPage />} />
            <Route
              path="/veiculos/:id"
              element={<PlaceholderPage title="Detalhe do veículo" />}
            />
            <Route path="/motoristas" element={<DriversPage />} />
            <Route
              path="/motoristas/:id"
              element={<PlaceholderPage title="Detalhe do motorista" />}
            />
            <Route path="/clientes" element={<ClientsPage />} />
            <Route
              path="/clientes/:id"
              element={<PlaceholderPage title="Detalhe do cliente" />}
            />

            <Route path="/relatorios" element={<ReportsPage />} />
            <Route path="/calculadora-frete" element={<FreightCalculatorPage />} />

            <Route
              path="/configuracoes"
              element={<PlaceholderPage title="Configurações" />}
            />
            <Route path="/configuracoes/categorias" element={<CategoriesPage />} />
            <Route
              path="/configuracoes/perfil"
              element={<PlaceholderPage title="Perfil" />}
            />
            <Route path="/ajuda" element={<PlaceholderPage title="Ajuda" />} />

            <Route
              path="*"
              element={
                <PlaceholderPage
                  title="Página não encontrada"
                  subtitle="O endereço acessado não existe."
                  message="Use o menu ao lado para voltar."
                />
              }
            />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
