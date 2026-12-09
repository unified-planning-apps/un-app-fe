import { useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useMyReports } from '#/hooks/use-fieldops'
import { Button, EmptyState, Loading, Notice, PageHeader, Panel, Pill, Table, errorMessage, filterTone, fmtDate } from '#/components/fieldops/ui'
import { ReportDialog } from '#/components/fieldops/report/ReportDialog'

export const Route = createFileRoute('/admin/_admin/agent/reports')({ component: MyReports })

function MyReports() {
  const reports = useMyReports({ limit: 100 })
  const [viewing, setViewing] = useState<number | null>(null)
  const items = reports.data?.items ?? []
  return (
    <div className="space-y-6 pb-10">
      <PageHeader title="My reports" subtitle="Every report you sent, with the result of the automatic checks." actions={<Link to="/admin/agent/report"><Button>New report</Button></Link>} />
      <Panel title={`Reports (${reports.data?.total ?? 0})`}>
        {reports.isLoading && <Loading />}
        {reports.isError && <Notice tone="danger">{errorMessage(reports.error)}</Notice>}
        {reports.data && items.length === 0 && <EmptyState title="You have not sent any report yet" hint="Use New report to send your first weekly report." />}
        {items.length > 0 && (
          <Table columns={['Period', 'Type', 'Tests', 'Confirmed', 'Deaths', 'Result', '']} minWidth={760}>
            {items.map((r) => (
              <tr key={r.id}>
                <td>{fmtDate(r.report_date)}<div className="text-[11px]" style={{ color: 'var(--hs-text-3)' }}>Week {r.iso_week}</div></td>
                <td>{r.report_type === 'event' ? 'Event notification' : 'Weekly report'}</td>
                <td>{r.tests_done ?? '-'}</td>
                <td>{r.cases_confirmed ?? '-'}</td>
                <td>{r.deaths ?? '-'}</td>
                <td><Pill tone={filterTone(r.filter_status)}>{r.filter_status === 'flagged' ? 'to review' : r.filter_status}</Pill>{r.filter_reason && <div className="mt-1 max-w-[240px] text-[11px]" style={{ color: 'var(--hs-text-3)' }}>{r.filter_reason}</div>}</td>
                <td><Button variant="secondary" size="sm" onClick={() => setViewing(r.id)}>View</Button></td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      <ReportDialog id={viewing} mine onClose={() => setViewing(null)} />
    </div>
  )
}
