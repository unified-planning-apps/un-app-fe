import { Link, createFileRoute } from '@tanstack/react-router'
import { Activity, Bell, ClipboardList, Salad } from 'lucide-react'
import { useAgentOverview } from '#/hooks/use-fieldops'
import { LEVEL_LABEL, type Level } from '#/lib/api/fieldops'
import { BarSeries } from '#/components/fieldops/charts'
import { Button, EmptyState, LevelBadge, Loading, Notice, PageHeader, Panel, Pill, StatCard, errorMessage, timeAgo } from '#/components/fieldops/ui'

export const Route = createFileRoute('/admin/_admin/agent/')({ component: AgentHome })

const toneOf = (level?: Level | null) => (level === 'ROUGE' ? 'danger' : level === 'ORANGE' ? 'warning' : level === 'VERT' ? 'success' : undefined)
const KIND = { malaria: 'Malaria', nutrition: 'Malnutrition' } as const

function AgentHome() {
  const overview = useAgentOverview()
  if (overview.isLoading) return <Loading rows={4} />
  if (overview.isError || !overview.data) return <Notice tone="warning">{overview.isError ? errorMessage(overview.error) : 'This account is not linked to an approved field agent profile.'}</Notice>
  const ov = overview.data
  const malaria = ov.risk.malaria
  const nutrition = ov.risk.nutrition
  const first = ov.agent.full_name.split(' ')[0]
  const mine = ov.my_reports

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title={`Hello ${first}`}
        subtitle={`${ov.region.name}${ov.agent.facility ? ` - ${ov.agent.facility}` : ''}`}
        actions={<Link to="/admin/agent/report"><Button>New report</Button></Link>}
      />

      {!ov.current_week.submitted && (
        <Notice tone="warning">
          Your weekly report for week {ov.current_week.iso_week} has not been sent yet.{' '}
          <Link to="/admin/agent/report" className="font-semibold underline">Submit it now</Link>.
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={<Activity size={18} />} label="Malaria risk" value={malaria?.level ? LEVEL_LABEL[malaria.level] : 'Not computed'} hint={malaria?.score !== null && malaria?.score !== undefined ? `Risk score ${Math.round(malaria.score * 100)}%` : undefined} tone={toneOf(malaria?.level)} />
        <StatCard icon={<Salad size={18} />} label="Malnutrition risk" value={nutrition?.level ? LEVEL_LABEL[nutrition.level] : 'Not computed'} hint={nutrition?.value !== null && nutrition?.value !== undefined ? `Predicted GAM ${nutrition.value.toFixed(1)}%` : undefined} tone={toneOf(nutrition?.level)} />
        <StatCard icon={<Bell size={18} />} label="Open alerts in your region" value={ov.alerts.length} to="/admin/agent/alerts" tone={ov.alerts.length > 0 ? 'warning' : 'success'} />
        <StatCard icon={<ClipboardList size={18} />} label="My reports" value={mine.accepted + mine.flagged + mine.rejected} hint={`${mine.accepted} accepted, ${mine.flagged} to review, ${mine.rejected} rejected`} to="/admin/agent/reports" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Panel className="lg:col-span-3" title="Confirmed cases in your region" description="Accepted weekly reports of the agents of your region, last 12 weeks.">
          {ov.weekly.length === 0 ? (
            <EmptyState title="No accepted report yet" hint="The chart appears as soon as reports are accepted." />
          ) : (
            <BarSeries ariaLabel="Confirmed cases per week" labels={ov.weekly.map((w) => `W${w.iso_week}`)} values={ov.weekly.map((w) => w.cases)} />
          )}
        </Panel>
        <Panel className="lg:col-span-2" title="Open alerts" actions={<Link to="/admin/agent/alerts" className="text-xs font-semibold" style={{ color: 'var(--hs-accent)' }}>See all</Link>}>
          {ov.alerts.length === 0 ? (
            <EmptyState title="No open alert" hint="Your region has no active alert." />
          ) : (
            <ul className="space-y-3">
              {ov.alerts.map((a) => (
                <li key={a.id} className="flex items-start gap-3">
                  <LevelBadge level={a.level} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium" style={{ color: 'var(--hs-text)' }}>{a.headline}</p>
                    <p className="text-xs" style={{ color: 'var(--hs-text-3)' }}>{KIND[a.kind]} - updated {timeAgo(a.updated_at)}</p>
                  </div>
                  {a.status === 'dispatched' && <Pill tone="info">sent</Pill>}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  )
}
