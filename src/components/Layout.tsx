import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation, NavLink, Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { LoginCard } from '@/components/LoginCard'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Building2,
  LayoutDashboard,
  Users,
  Home,
  Zap,
  CalendarCheck2,
  LogOut,
  Menu,
  X,
  UserCircle2,
  ClipboardList,
  FileText,
  ShieldCheck,
  UserPlus,
} from 'lucide-react'

export default function Layout() {
  const { user, isLoading, logout } = useAuth()
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const lastPath = useRef(pathname)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    window.scrollTo({ top: 0, behavior: 'instant' })
    mainRef.current?.focus({ preventScroll: true })
    setMobileMenuOpen(false)
  }, [pathname])

  if (isLoading) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <p className="text-muted-foreground animate-pulse">Carregando sistema…</p>
      </div>
    )
  }

  if (!user) {
    return <LoginCard />
  }

  const navItems = [
    { to: '/', label: 'Painel Geral', icon: LayoutDashboard },
    { to: '/fechamento', label: 'Fechamento Rápido', icon: Zap, highlight: true },
    { to: '/lancamentos', label: 'Lançamentos', icon: ClipboardList },
    { to: '/pessoas', label: 'Pessoas', icon: UserPlus },
    { to: '/extrato', label: 'Extrato Mensal', icon: FileText },
    { to: '/corretores', label: 'Corretores', icon: Users },
    { to: '/captacoes', label: 'Captações', icon: Home },
    { to: '/apuracao', label: 'Apuração Mensal', icon: CalendarCheck2 },
    { to: '/admin', label: 'Admin', icon: ShieldCheck },
  ]

  return (
    <div className="min-h-dvh flex flex-col bg-background text-foreground">
      {/* Skip link for accessibility */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:ring-2 focus:ring-ring border shadow"
      >
        Pular para o conteúdo principal
      </a>

      {/* Header */}
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="flex items-center gap-2 font-bold text-lg tracking-tight hover:opacity-90 transition-opacity"
            >
              <div className="w-9 h-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shadow-sm">
                <Building2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col">
                <span className="leading-none text-base">ImobComissões</span>
                <span className="text-[10px] text-muted-foreground font-normal tracking-wide uppercase">
                  Gestão & Fechamento
                </span>
              </div>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav aria-label="Navegação Principal" className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-primary/10 text-primary font-semibold'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    } ${item.highlight ? 'border border-primary/30 text-primary' : ''}`
                  }
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              )
            })}
          </nav>

          {/* User & Logout */}
          <div className="hidden md:flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <UserCircle2 className="w-4 h-4 text-primary" aria-hidden="true" />
              <span className="font-medium text-foreground">{user.name || user.email}</span>
              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                Gestor
              </Badge>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={logout}
              className="text-muted-foreground hover:text-destructive"
              aria-label="Sair da conta"
            >
              <LogOut className="w-4 h-4 mr-1" aria-hidden="true" />
              <span>Sair</span>
            </Button>
          </div>

          {/* Mobile menu trigger */}
          <div className="flex md:hidden items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile Nav Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b bg-background px-4 pt-2 pb-4 space-y-2">
            <nav aria-label="Navegação Mobile" className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium ${
                        isActive
                          ? 'bg-primary/10 text-primary font-semibold'
                          : 'text-muted-foreground hover:bg-muted'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                )
              })}
            </nav>
            <div className="pt-3 border-t flex items-center justify-between text-xs">
              <span className="text-muted-foreground">{user.email}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={logout}
                className="text-destructive h-8 px-2"
              >
                <LogOut className="w-4 h-4 mr-1" aria-hidden="true" />
                Sair
              </Button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main id="main" ref={mainRef} tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t py-4 text-center text-xs text-muted-foreground bg-muted/20">
        <div className="container px-4">
          Sistema Interno de Comissões Imobiliárias — 60% Captação / 40% Locação • Reserva de Abril
        </div>
      </footer>
    </div>
  )
}
