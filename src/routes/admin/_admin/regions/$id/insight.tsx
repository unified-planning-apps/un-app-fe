import { createFileRoute, Link, Outlet, useRouterState } from '@tanstack/react-router'
import { ChevronRight, History, Rows3, Salad, Sparkles, Users } from 'lucide-react'
import { getRegionMeta } from '#/lib/regions'
import { useAuthStore } from '#/stores/auth-store'
import { useRegionStatus } from '#/hooks/use-fieldops'
import { RegionHero } from '#/components/fieldops/region'

export const Route = createFileRoute('/admin/_admin/regions/$id/insight')({
  component: InsightLayout,
})

function InsightLayout() {
  const role = useAuthStore((s) => s.user?.role ?? 'viewer')
  const regionId = Route.useParams().id
  const region = getRegionMeta(regionId)
  const displayName = region?.name ?? regionId
  const status = useRegionStatus(regionId)
  const pathname = useRouterState({ select: (st) => st.location.pathname })

  const tabs = [
    { to: `/admin/regions/${regionId}/insight/ai`, label: 'Prediction Result', icon: <Sparkles size={15} />, roles: null },
    { to: `/admin/regions/${regionId}/insight/history`, label: 'Climate History', icon: <History size={15} />, roles: null },
    { to: `/admin/regions/${regionId}/insight/recipes`, label: 'Recipes', icon: <Salad size={15} />, roles: null },
    { to: `/admin/regions/${regionId}/insight/reports`, label: 'Field Reports', icon: <Rows3 size={15} />, roles: null },
    { to: `/admin/regions/${regionId}/insight/agents`, label: 'Agents', icon: <Users size={15} />, roles: ['regional', 'national', 'admin'] },
  ].filter(({ roles }) => roles === null || roles.includes(role))

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-sm" style={{ color: 'var(--hs-text-3)' }}>
        <Link to="/admin/regions" className="font-medium hover:underline">Regions</Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span className="font-semibold" style={{ color: 'var(--hs-text)' }}>{displayName}</span>
      </nav>

      <div className="mb-5">
        <RegionHero
          name={displayName}
          capital={region?.chef_lieu}
          malaria={status.data?.malaria?.level}
          nutrition={status.data?.nutrition?.level}
          facts={region ? [
            { label: 'Population', value: `${(region.population_2023 / 1_000_000).toFixed(2)} M` },
            { label: 'Area', value: `${region.area_km2.toLocaleString('en-GB')} km²` },
            { label: 'Districts', value: String(region.districts_count) },
            { label: 'Health facilities', value: String(region.health_facilities) },
          ] : []}
        />
      </div>

      <nav className="hs-tabs mb-6" aria-label="Region sections">
        {tabs.map(({ to, label, icon }) => (
          <Link key={to} to={to} className="hs-tab" activeOptions={{ exact: true }}>
            {icon}
            {label}
          </Link>
        ))}
      </nav>

      <div key={pathname} className="animate-in fade-in-0 duration-200">
        <Outlet />
      </div>
    </div>
  )
}
