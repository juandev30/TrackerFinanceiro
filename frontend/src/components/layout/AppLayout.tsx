import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  ArrowLeftRight, ChartColumn, LayoutDashboard, LogOut, Menu, Moon, Settings, Sparkles, Sun, Tags, Target, X,
} from 'lucide-react'
import { useAuth, useTheme } from '@/hooks/useContexts'
import { initials } from '@/utils/format'
import { cn } from '@/utils/cn'
import { Logo } from './Logo'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/transacoes', label: 'Transações', icon: ArrowLeftRight },
  { to: '/categorias', label: 'Categorias', icon: Tags },
  { to: '/metas', label: 'Metas', icon: Target },
  { to: '/relatorios', label: 'Relatórios', icon: ChartColumn },
  { to: '/insights', label: 'Insights', icon: Sparkles },
]

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Navegação principal">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'group flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors',
              isActive ? 'bg-surface-2 text-fg font-medium' : 'text-muted hover:bg-surface-2/60 hover:text-fg',
            )
          }
        >
          <Icon className="size-4" />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}

function SidebarFooter({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth()
  const { theme, toggle } = useTheme()
  return (
    <div className="flex flex-col gap-0.5 border-t border-border pt-3">
      <button
        onClick={toggle}
        className="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-muted transition hover:bg-surface-2/60 hover:text-fg"
      >
        {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
        {theme === 'dark' ? 'Tema claro' : 'Tema escuro'}
      </button>
      <NavLink
        to="/configuracoes"
        onClick={onNavigate}
        className={({ isActive }) =>
          cn(
            'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition',
            isActive ? 'bg-surface-2 text-fg font-medium' : 'text-muted hover:bg-surface-2/60 hover:text-fg',
          )
        }
      >
        <Settings className="size-4" />
        Configurações
      </NavLink>
      <div className="mt-2 flex items-center gap-2.5 rounded-md px-2.5 py-2">
        <div className="flex size-7 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-[11px] font-semibold text-white">
          {initials(user?.name ?? '')}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{user?.name}</p>
          <p className="truncate text-xs text-subtle">{user?.email}</p>
        </div>
        <button onClick={logout} className="rounded-md p-1.5 text-subtle transition hover:bg-surface-2 hover:text-fg" aria-label="Sair" title="Sair">
          <LogOut className="size-4" />
        </button>
      </div>
    </div>
  )
}

export function AppLayout() {
  const [open, setOpen] = useState(false)
  const location = useLocation()

  useEffect(() => setOpen(false), [location.pathname])

  return (
    <div className="min-h-dvh">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-border bg-bg px-3 py-4 lg:flex">
        <div className="mb-6 px-2.5">
          <Logo />
        </div>
        <div className="flex-1">
          <NavItems />
        </div>
        <SidebarFooter />
      </aside>

      {/* Topbar mobile */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-bg/80 px-4 backdrop-blur-md lg:hidden">
        <Logo />
        <button onClick={() => setOpen(true)} className="rounded-md p-2 text-muted hover:text-fg" aria-label="Abrir menu">
          <Menu className="size-5" />
        </button>
      </header>

      {/* Drawer mobile */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-black/60" onClick={() => setOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] animate-slide-up flex-col border-r border-border bg-bg px-3 py-4">
            <div className="mb-6 flex items-center justify-between px-2.5">
              <Logo />
              <button onClick={() => setOpen(false)} className="rounded-md p-1.5 text-muted hover:text-fg" aria-label="Fechar menu">
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1">
              <NavItems onNavigate={() => setOpen(false)} />
            </div>
            <SidebarFooter onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <main className="lg:pl-60">
        <div key={location.pathname} className="mx-auto w-full max-w-7xl animate-fade-in px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
