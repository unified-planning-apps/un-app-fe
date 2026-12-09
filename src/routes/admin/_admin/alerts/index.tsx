import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useAlerts, useDispatches } from '#/hooks/use-fieldops'
import { LEVELS, LEVEL_LABEL } from '#/lib/api/fieldops'
import { regionOptions } from '#/components/fieldops/regions'
import { EmptyState, Field, LevelBadge, Loading, PageHeader, Panel, Pill, Table, fmtDateTime, inputClass } from '#/components/fieldops/ui'

export const Route = createFileRoute('/admin/_admin/alerts/')({ component: AlertsPage })

function AlertsPage() {
  const [status, setStatus] = useState('')
  const [level, setLevel] = useState('')
  const [region, setRegion] = useState('')
  const [kind, setKind] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const alerts = useAlerts({ status: status || undefined, level: level || undefined, region_id: region || undefined, kind: kind || undefined })
  const dispatches = useDispatches({ region_id: region || undefined, kind: kind || undefined, date_from: from || undefined, date_to: to || undefined })

  return (
    <div className="space-y-6 pb-10">
      <PageHeader title="Alerts and SMS dispatches" subtitle="Alerts created by the models and the messages sent to field agents" />

      <Panel>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
          <Field label="Status">
            <select className={inputClass} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All</option><option value="open">To send</option><option value="dispatched">Sent</option><option value="closed">Closed</option>
            </select>
          </Field>
          <Field label="Level">
            <select className={inputClass} value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="">All</option>{LEVELS.slice(2).map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}
            </select>
          </Field>
          <Field label="Region">
            <select className={inputClass} value={region} onChange={(e) => setRegion(e.target.value)}>
              <option value="">All</option>{regionOptions().map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </Field>
          <Field label="Type">
            <select className={inputClass} value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">All</option><option value="malaria">Malaria</option><option value="nutrition">Nutrition</option>
            </select>
          </Field>
          <Field label="Dispatches from"><input type="date" className={inputClass} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="Dispatches to"><input type="date" className={inputClass} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>
      </Panel>

      <Panel title={`Alerts (${alerts.data?.total ?? 0})`}>
        {alerts.isLoading ? <Loading /> : alerts.data?.items.length === 0 ? <EmptyState title="No alert matches these filters" /> : (
          <Table columns={['Updated', 'Region', 'Type', 'Level', 'Status', 'Dispatches', '']} minWidth={720}>
            {alerts.data?.items.map((a) => (
              <tr key={a.id}>
                <td>{fmtDateTime(a.updated_at)}</td>
                <td>{a.region_name}</td>
                <td>{a.kind}</td>
                <td><LevelBadge level={a.level} /></td>
                <td><Pill tone={a.status === 'dispatched' ? 'success' : a.status === 'closed' ? 'neutral' : 'warning'}>{a.status === 'open' ? 'To send' : a.status === 'dispatched' ? 'Sent' : 'Closed'}</Pill></td>
                <td>{a.dispatch_count}</td>
                <td>{a.status !== 'closed' && <Link to="/admin/regions/$id/insight/ai" params={{ id: a.region_id }} className="text-xs font-medium" style={{ color: 'var(--primary)' }}>Prepare SMS</Link>}</td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>

      <Panel title={`SMS dispatch history (${dispatches.data?.total ?? 0})`}>
        {dispatches.isLoading ? <Loading /> : dispatches.data?.items.length === 0 ? <EmptyState title="No dispatch matches these filters" /> : (
          <Table columns={['Date', 'Region', 'Type', 'Level', 'Agents', 'Delivered', 'Sent by', 'Message']} minWidth={900}>
            {dispatches.data?.items.map((x) => (
              <tr key={x.id}>
                <td>{fmtDateTime(x.created_at)}</td>
                <td>{x.region_name}</td>
                <td>{x.kind ?? '-'}</td>
                <td><LevelBadge level={x.level} /></td>
                <td>{x.agents ?? '-'}</td>
                <td>{x.delivered} / {x.recipients}</td>
                <td>{x.sent_by ?? '-'}</td>
                <td title={x.message}><span className="line-clamp-2 max-w-xs text-xs">{x.message}</span></td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  )
}
