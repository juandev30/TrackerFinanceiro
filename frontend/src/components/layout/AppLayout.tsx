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

const navItemBase = 'flex h-10 items-center gap-3 rounded-full px-4 text-sm transition-colors'
const navItemState = (isActive: boolean) =>
  isActive
    ? 'bg-accent text-on-accent font-semibold shadow-glow'
    : 'text-muted hover:bg-surface-2 hover:text-fg'

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1" aria-label="Navegação principal">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) => cn('group', navItemBase, navItemState(isActive))}
        >
          <Icon className="size-[18px]" strokeWidth={1.75} />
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
    <div className="flex flex-col gap-1 border-t border-border pt-3">
      <button onClick={toggle} className={cn(navItemBase, 'text-muted hover:bg-surface-2 hover:text-fg')}>
        {theme === 'dark' ? <Sun className="size-[18px]" strokeWidth={1.75} /> : <Moon className="size-[18px]" strokeWidth={1.75} />}
        {theme === 'dark' ? 'Tema claro' : 'Tema escuro'}
      </button>
      <NavLink
        to="/configuracoes"
        onClick={onNavigate}
        className={({ isActive }) => cn(navItemBase, navItemState(isActive))}
      >
        <Settings className="size-[18px]" strokeWidth={1.75} />
        Configurações
      </NavLink>
      <div className="mt-2 flex items-center gap-3 rounded-2xl bg-surface-2 p-2.5">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-3 text-xs font-semibold text-fg">
          {initials(user?.name ?? '')}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-fg">{user?.name}</p>
          <p className="truncate text-xs text-subtle">{user?.email}</p>
        </div>
        <button
          onClick={logout}
          className="flex size-8 shrink-0 items-center justify-center rounded-full text-subtle transition-colors hover:bg-surface-3 hover:text-fg"
          aria-label="Sair"
          title="Sair"
        >
          <LogOut className="size-4" strokeWidth={1.75} />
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
    <div className="min-h-dvh bg-bg">
      {/* Sidebar desktop: painel flutuante */}
      <aside className="fixed inset-y-3 left-3 z-30 hidden w-60 flex-col overflow-y-auto rounded-3xl border border-border bg-surface p-4 shadow-card lg:flex">
        <div className="mb-8 px-2 pt-1">
          <Logo />
        </div>
        <div className="flex-1">
          <NavItems />
        </div>
        <SidebarFooter />
      </aside>

      {/* Topbar mobile */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-bg/80 px-4 backdrop-blur-md lg:hidden">
        <Logo />
        <button
          onClick={() => setOpen(true)}
          className="flex size-10 items-center justify-center rounded-full bg-surface-2 text-muted transition-colors hover:text-fg"
          aria-label="Abrir menu"
        >
          <Menu className="size-[18px]" strokeWidth={1.75} />
        </button>
      </header>

      {/* Drawer mobile */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-black/60" onClick={() => setOpen(false)} aria-hidden />
          <aside className="absolute inset-y-3 left-3 flex w-72 max-w-[85vw] animate-slide-up flex-col overflow-y-auto rounded-3xl border border-border bg-surface p-4 shadow-pop">
            <div className="mb-8 flex items-center justify-between px-2 pt-1">
              <Logo />
              <button
                onClick={() => setOpen(false)}
                className="flex size-9 items-center justify-center rounded-full bg-surface-2 text-muted transition-colors hover:text-fg"
                aria-label="Fechar menu"
              >
                <X className="size-[18px]" strokeWidth={1.75} />
              </button>
            </div>
            <div className="flex-1">
              <NavItems onNavigate={() => setOpen(false)} />
            </div>
            <SidebarFooter onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <main className="lg:pl-[16.5rem]">
        <div key={location.pathname} className="mx-auto w-full max-w-7xl animate-fade-in px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
