import { useState } from 'react'
import { Outlet } from 'react-router'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { useAuth } from '@/features/auth/useAuth'

/**
 * Casca da aplicacao — §5/§68.
 * >= 1024px: sidebar fixa. Abaixo: drawer.
 */
export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { signOut } = useAuth()

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden lg:block">
        <Sidebar onSignOut={signOut} />
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-navy/50"
          />
          <div className="absolute inset-y-0 left-0">
            <Sidebar onNavigate={() => setMenuOpen(false)} onSignOut={signOut} />
          </div>
        </div>
      )}

      <div className="lg:pl-[260px]">
        <Topbar onOpenMenu={() => setMenuOpen(true)} />
        <main className="px-4 py-6 lg:px-7 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
