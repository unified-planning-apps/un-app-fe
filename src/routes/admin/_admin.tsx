import { useEffect, useState } from 'react'
import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouterState } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Activity, Bell, ChevronDown, ClipboardList, CloudSun, FileBarChart, FilePlus, HeartPulse, LayoutDashboard, LogOut, Map as MapIcon, Menu, Package, PanelLeftClose, PanelLeftOpen, Play, Salad, Search, User as UserIcon, Users, X } from 'lucide-react'
import type { ReactElement } from 'react'
import '#/styles/hs-design.css'
import ParaglideLocaleSwitcher from '#/components/LocaleSwitcher'
import ThemeToggle from '#/components/ThemeToggle'
import BrandLogo from '#/components/BrandLogo'
import CommandPalette from '#/components/shell/CommandPalette'
import { Popover, PopoverContent, PopoverTrigger } from '#/components/ui/popover'
import { Avatar, Button, notify, timeAgo, useIsAdmin } from '#/components/fieldops/ui'
import { isHydrated, markHydrated } from '#/components/fieldops/motion'
import { fieldApi } from '#/lib/api/fieldops'
import { useAgentOverview, useAgentProfile, usePredictionStatus, useRunPredictions } from '#/hooks/use-fieldops'
import { regionLabel } from '#/components/fieldops/regions'
import { useAuthStore } from '#/stores/auth-store'
import { useLogout } from '#/hooks/use-auth'
import { ROLE_LABELS } from '#/shared/constants'
import { IS_DEMO } from '#/env'

export const Route = createFileRoute('/admin/_admin')({
  beforeLoad: () => {
    if (typeof window === 'undefined') return
    // Demo mode: auth store is pre-seeded client-side, skip the check
    // to avoid SSR/client hydration mismatch (server has no localStorage).
    if (IS_DEMO) return
    const { isAuthenticated } = useAuthStore.getState()
    if (!isAuthenticated) {
      throw redirect({ to: '/auth/signin' })
    }
  },
  component: AdminLayout,
})

interface NavItem {
  to: string
  label: string
  icon: ReactElement
  roles?: readonly string[]
}

interface NavSection {
  label: string
  items: readonly NavItem[]
}

const NAV_SECTIONS: readonly NavSection[] = [
  {
    label: 'Monitoring',
    items: [
      { to: '/admin/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
      { to: '/admin/regions', label: 'Regions Map', icon: <MapIcon size={18} /> },
      { to: '/admin/alerts', label: 'Alerts', icon: <Bell size={18} /> },
      { to: '/admin/weather', label: 'National Weather', icon: <CloudSun size={18} /> },
    ],
  },
  {
    label: 'Resources',
    items: [
      { to: '/admin/recipes', label: 'Nutrition Recipes', icon: <Salad size={18} /> },
      { to: '/admin/stocks', label: 'Humanitarian Stocks', icon: <Package size={18} />, roles: ['national', 'admin'] },
      { to: '/admin/reports', label: 'Reports', icon: <FileBarChart size={18} /> },
    ],
  },
  {
    label: 'Administration',
    items: [
      { to: '/admin/models', label: 'ML Models', icon: <Activity size={18} />, roles: ['national', 'admin'] },
      { to: '/admin/users', label: 'Users', icon: <Users size={18} />, roles: ['admin'] },
    ],
  },
]

/** Navigation of a field agent: their own region, their reports and their alerts only. */
const AGENT_SECTIONS: readonly NavSection[] = [
  {
    label: 'My work',
    items: [
      { to: '/admin/agent', label: 'My region', icon: <LayoutDashboard size={18} /> },
      { to: '/admin/agent/report', label: 'Submit a report', icon: <FilePlus size={18} /> },
      { to: '/admin/agent/reports', label: 'My reports', icon: <ClipboardList size={18} /> },
      { to: '/admin/agent/recipes', label: 'Recipes', icon: <Salad size={18} /> },
      { to: '/admin/agent/alerts', label: 'Alerts', icon: <Bell size={18} /> },
    ],
  },
]

const EASE = [0.22, 1, 0.36, 1] as const

/** State of the last model run and the action to refresh it. `compact` is the icon-only version of the collapsed sidebar. */
function RunCard({ compact = false }: { compact?: boolean }) {
  const status = usePredictionStatus()
  const run = useRunPredictions()
  const admin = useIsAdmin()
  const current = status.data?.run
  const running = current?.status === 'running'

  const text = running && current
    ? `Computing ${current.regions_done} of ${current.regions_total} regions.`
    : current
      ? `Last run ${timeAgo(current.finished_at ?? current.started_at)}.`
      : 'No prediction has been computed yet.'

  const start = () =>
    run.mutate(undefined, {
      onSuccess: (r) => notify.info(r.already_running ? 'A prediction run is already in progress' : 'Predictions started'),
      onError: (e) => notify.error(e instanceof Error ? e.message : 'Could not start the predictions'),
    })

  if (compact) {
    return admin ? (
      <button type="button" className="hs-iconbtn mx-auto" onClick={start} disabled={run.isPending || running} title={`Run predictions. ${text}`} aria-label="Run predictions">
        <Play size={16} aria-hidden="true" />
      </button>
    ) : null
  }
  return (
    <div className="hs-promo">
      <p className="text-sm font-bold" style={{ color: 'var(--hs-text)' }}>Model run</p>
      <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--hs-text-3)' }}>{text}</p>
      {admin && (
        <Button className="mt-3 w-full" loading={run.isPending || running} onClick={start}>
          <Play size={14} aria-hidden="true" /> Run predictions
        </Button>
      )}
    </div>
  )
}

interface SidebarProps {
  sections: NavSection[]
  alertCount: number
  agentRegion?: string | null
  collapsed?: boolean
  onNavigate?: () => void
  onToggle?: () => void
}

function SidebarContent({ sections, alertCount, agentRegion, collapsed = false, onNavigate, onToggle }: SidebarProps) {
  return (
    <>
      <div className={`flex shrink-0 items-center px-5 pb-4 pt-5 ${collapsed ? 'justify-center px-0' : 'justify-between'}`}>
        {collapsed ? (
          <span className="hs-icon-tile !h-10 !w-10" aria-label="HealthShield"><HeartPulse size={20} aria-hidden="true" /></span>
        ) : (
          <Link to={agentRegion ? '/admin/agent' : '/admin/dashboard'} onClick={onNavigate} aria-label="HealthShield home"><BrandLogo className="h-8 w-auto" /></Link>
        )}
        {onToggle && !collapsed && (
          <button type="button" onClick={onToggle} className="hs-iconbtn !h-9 !w-9 !rounded-lg" aria-label="Collapse the sidebar" aria-expanded="true"><PanelLeftClose size={16} aria-hidden="true" /></button>
        )}
      </div>
      {onToggle && collapsed && (
        <div className="flex justify-center pb-3">
          <button type="button" onClick={onToggle} className="hs-iconbtn !h-9 !w-9 !rounded-lg" aria-label="Expand the sidebar" aria-expanded="false"><PanelLeftOpen size={16} aria-hidden="true" /></button>
        </div>
      )}

      <nav className="min-h-0 flex-1 space-y-6 overflow-y-auto pb-4 pt-1" aria-label="Main navigation">
        {sections.map((section) => (
          <div key={section.label}>
            <p className="hs-nav-section">{collapsed ? '' : section.label}</p>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const isAlerts = item.to === '/admin/alerts' || item.to === '/admin/agent/alerts'
                return (
                  <Link key={item.to} to={item.to} className="hs-nav-flat" onClick={onNavigate} title={collapsed ? item.label : undefined} aria-label={collapsed ? item.label : undefined}>
                    <span className="shrink-0" aria-hidden="true">{item.icon}</span>
                    <span className="hs-nav-label truncate">{item.label}</span>
                    {isAlerts && alertCount > 0 && (
                      <span className="hs-nav-count-wrap ml-auto">
                        <span className="hs-nav-count" aria-label={`${alertCount} open alerts`}>{alertCount > 99 ? '99+' : alertCount}</span>
                      </span>
                    )}
                    {isAlerts && alertCount > 0 && collapsed && <span className="absolute right-2 top-2 h-2 w-2 rounded-full" style={{ background: '#ef4444', boxShadow: '0 0 0 2px var(--hs-surface)' }} aria-hidden="true" />}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {!IS_DEMO && !agentRegion && <div className={`shrink-0 ${collapsed ? 'flex justify-center pb-5' : 'p-4'}`}><RunCard compact={collapsed} /></div>}
      {agentRegion && !collapsed && (
        <div className="shrink-0 p-4">
          <div className="hs-promo">
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--hs-text-3)' }}>Your region</p>
            <p className="mt-1 text-sm font-bold" style={{ color: 'var(--hs-text)' }}>{agentRegion}</p>
          </div>
        </div>
      )}
    </>
  )
}

function UserMenu() {
  const user = useAuthStore((s) => s.user)
  const logout = useLogout()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const name = user?.full_name || user?.username || ''
  const { isAgent } = useAgentProfile()

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-[var(--hs-surface-2)]" aria-label="Account menu">
          <Avatar name={name} size={36} />
          <span className="hidden text-left sm:block">
            <span className="block text-sm font-semibold leading-tight" style={{ color: 'var(--hs-text)' }}>{name}</span>
            <span className="block text-xs leading-tight" style={{ color: 'var(--hs-text-3)' }}>
              {isAgent ? 'Field agent' : user ? ROLE_LABELS[user.role as keyof typeof ROLE_LABELS] ?? user.role : ''}
            </span>
          </span>
          <ChevronDown size={14} className="hidden sm:block" style={{ color: 'var(--hs-text-3)' }} aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 rounded-2xl p-1.5">
        <Link to="/admin/profile" className="hs-nav" onClick={() => setOpen(false)}>
          <UserIcon size={16} aria-hidden="true" /> My profile
        </Link>
        <button type="button" className="hs-nav w-full" style={{ color: 'var(--hs-danger-fg)' }} onClick={() => { setOpen(false); logout(); navigate({ to: '/auth/signin' }) }}>
          <LogOut size={16} aria-hidden="true" /> Sign out
        </button>
      </PopoverContent>
    </Popover>
  )
}

const COLLAPSE_KEY = 'hs.sidebar.collapsed'

function AdminLayout() {
  const user = useAuthStore((s) => s.user)
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const [drawer, setDrawer] = useState(false)
  const [search, setSearch] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const reduce = useReducedMotion()

  const role = user?.role ?? 'viewer'
  const profile = useAgentProfile()
  const isAgent = profile.isAgent
  const agentRegion = isAgent && profile.agent ? regionLabel(profile.agent.region_id) : null
  const sections = isAgent
    ? [...AGENT_SECTIONS]
    : NAV_SECTIONS.map((section) => ({
        ...section,
        items: section.items.filter((item) => !item.roles || item.roles.includes(role)),
      })).filter((section) => section.items.length > 0)
  const flat = sections.flatMap((s) => s.items)
  const navigate = useNavigate()
  const agentOverview = useAgentOverview(isAgent)

  const alerts = useQuery({
    queryKey: ['field', 'alerts-count'],
    queryFn: () => fieldApi.alerts({ status: 'open', limit: 1 }),
    refetchInterval: 60_000,
    staleTime: 30_000,
    enabled: !IS_DEMO && !isAgent && !profile.loading,
    retry: false,
  })
  const alertCount = isAgent ? (agentOverview.data?.alerts.length ?? 0) : (alerts.data?.total ?? 0)

  // The remembered sidebar state is read after the first render so that the server and client markup match.
  useEffect(() => {
    markHydrated()
    try { setCollapsed(window.localStorage.getItem(COLLAPSE_KEY) === '1') } catch { /* storage unavailable */ }
  }, [])
  const toggleCollapsed = () => setCollapsed((v) => {
    try { window.localStorage.setItem(COLLAPSE_KEY, v ? '0' : '1') } catch { /* storage unavailable */ }
    return !v
  })

  useEffect(() => { setDrawer(false) }, [pathname])
  // A field agent only uses the agent portal: send them there from any other page.
  useEffect(() => {
    if (isAgent && !pathname.startsWith('/admin/agent') && pathname !== '/admin/profile') navigate({ to: '/admin/agent' })
  }, [isAgent, pathname, navigate])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch((v) => !v) }
      if (e.key === 'Escape') setDrawer(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Do not flash national data to a read-only account while we find out whether it is a field agent.
  if (!IS_DEMO && role === 'viewer' && profile.loading) {
    return <div className="hs-shell flex h-screen w-full items-center justify-center text-sm" style={{ color: 'var(--hs-text-3)' }}>Loading your workspace</div>
  }

  return (
    <div className="hs-shell flex h-screen w-full">
      <a href="#main-content" className="hs-skip">Skip to content</a>

      <motion.aside
        className="hs-sidebar hidden shrink-0 flex-col overflow-hidden lg:flex"
        data-collapsed={collapsed}
        initial={false}
        animate={{ width: collapsed ? 76 : 264 }}
        transition={reduce ? { duration: 0 } : { duration: 0.24, ease: EASE }}
      >
        <SidebarContent sections={sections} alertCount={alertCount} agentRegion={agentRegion} collapsed={collapsed} onToggle={toggleCollapsed} />
      </motion.aside>

      <AnimatePresence>
        {drawer && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <motion.div className="absolute inset-0 bg-black/45" onClick={() => setDrawer(false)} aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
            <motion.aside
              className="hs-sidebar absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col"
              aria-label="Navigation menu"
              initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
              transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 38 }}
            >
              <div className="absolute right-3 top-4"><button type="button" onClick={() => setDrawer(false)} className="hs-iconbtn !h-9 !w-9" aria-label="Close menu"><X size={16} /></button></div>
              <SidebarContent sections={sections} alertCount={alertCount} agentRegion={agentRegion} onNavigate={() => setDrawer(false)} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="hs-topbar flex h-16 shrink-0 items-center gap-3 px-4 sm:px-6 lg:px-8">
          <button type="button" onClick={() => setDrawer(true)} className="hs-iconbtn lg:!hidden" aria-label="Open menu"><Menu size={18} /></button>

          <button type="button" onClick={() => setSearch(true)} className="hs-search max-w-md" aria-label="Search regions or pages">
            <Search size={16} aria-hidden="true" />
            <span className="flex-1 truncate">Search anything...</span>
            <kbd className="hs-kbd hidden sm:inline">Ctrl K</kbd>
          </button>

          <div className="ml-auto flex items-center gap-2">
            <ParaglideLocaleSwitcher />
            <ThemeToggle />
            <Link to={isAgent ? '/admin/agent/alerts' : '/admin/alerts'} className="hs-iconbtn" aria-label={`Alerts, ${alertCount} open`}>
              <Bell size={17} aria-hidden="true" />
              {alertCount > 0 && <span className="hs-iconbtn-dot" aria-hidden="true" />}
            </Link>
            <span className="mx-1 hidden h-7 w-px sm:block" style={{ background: 'var(--hs-line)' }} aria-hidden="true" />
            <UserMenu />
          </div>
        </header>

        <main id="main-content" className="flex-1 overflow-y-auto" tabIndex={-1}>
          <div className="mx-auto w-full max-w-[1440px] p-4 sm:p-6 lg:p-8">
            <motion.div
              key={pathname.split('/').slice(0, 3).join('/')}
              initial={reduce || !isHydrated() ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: EASE }}
            >
              <Outlet />
            </motion.div>
          </div>
        </main>
      </div>

      <CommandPalette open={search} onOpenChange={setSearch} pages={flat.map((i) => ({ to: i.to, label: i.label, icon: i.icon }))} />
    </div>
  )
}
