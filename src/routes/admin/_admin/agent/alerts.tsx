import { SmsText } from '#/components/fieldops/SmsText'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useAgentAlerts } from '#/hooks/use-fieldops'
import { EmptyState, LevelBadge, Loading, Notice, PageHeader, Panel, Pill, errorMessage, fmtDateTime } from '#/components/fieldops/ui'

export const Route = createFileRoute('/admin/_admin/agent/alerts')({ component: AgentAlerts })

const KIND = { malaria: 'Malaria', nutrition: 'Malnutrition' } as const
const STATUS: Record<string, string> = { open: 'Open', dispatched: 'Sent to agents', closed: 'Closed' }

function AgentAlerts() {
  const data = useAgentAlerts()
  if (data.isLoading) return <Loading rows={4} />
  if (data.isError || !data.data) return <Notice tone="warning">{data.isError ? errorMessage(data.error) : 'No data.'}</Notice>
  const { alerts, messages } = data.data
  return (
    <div className="space-y-6 pb-10">
      <PageHeader title="Alerts" subtitle="Alerts of your region and the messages sent to your phone." />
      <Panel title={`Alerts in your region (${alerts.length})`} description="Last 90 days.">
        {alerts.length === 0 ? <EmptyState title="No alert" hint="Your region has had no alert in the last 90 days." /> : (
          <ul className="divide-y" style={{ borderColor: 'var(--hs-line)' }}>
            {alerts.map((a) => (
              <li key={a.id} className="flex items-start gap-3 py-3">
                <LevelBadge level={a.level} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium" style={{ color: 'var(--hs-text)' }}>{a.headline}</p>
                  <p className="text-xs" style={{ color: 'var(--hs-text-3)' }}>{KIND[a.kind]} - updated {fmtDateTime(a.updated_at)}</p>
                </div>
                <Pill tone={a.status === 'closed' ? 'neutral' : a.status === 'open' ? 'warning' : 'info'}>{STATUS[a.status] ?? a.status}</Pill>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title={`Messages sent to me (${messages.length})`} description="SMS alerts received on your registered phone number.">
        {messages.length === 0 ? <EmptyState title="No message yet" /> : (
          <ul className="space-y-3">
            {messages.map((m) => (
              <li key={`${m.id}-${m.created_at}`} className="rounded-xl border p-4" style={{ borderColor: 'var(--hs-line)' }}>
                <div className="flex items-center justify-between gap-2"><span className="text-xs" style={{ color: 'var(--hs-text-3)' }}>{fmtDateTime(m.created_at)}</span><Pill tone={m.status === 'queued' ? 'success' : 'danger'}>{m.status === 'queued' ? 'delivered to the operator' : 'not delivered'}</Pill></div>
                <p className="mt-1 text-sm" style={{ color: 'var(--hs-text)' }}><SmsText message={m.message} /></p>
                {m.kind === 'recipe' && <Link to="/admin/agent/recipes" className="mt-2 inline-block text-sm font-semibold" style={{ color: 'var(--hs-accent)' }}>Read the full recipe</Link>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}
