import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { ClipboardPlus, Download } from 'lucide-react'
import { useAgents, useCreateFieldReport, useFieldReports, useReviewFieldReport, useSimulateSms } from '#/hooks/use-fieldops'
import { downloadFile, fieldReportsExportPath, type FieldReport } from '#/lib/api/fieldops'
import { Button, EmptyState, Field, Loading, Notice, Panel, Pill, Table, errorMessage, filterTone, fmtDate, inputClass, notify, useCanWrite, useDebounced, useIsAdmin } from '#/components/fieldops/ui'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '#/components/ui/dialog'
import { ReportForm } from '#/components/fieldops/report/ReportForm'
import { ReportDialog } from '#/components/fieldops/report/ReportDialog'
import { REGIONS } from '#/components/fieldops/regions'

export const Route = createFileRoute('/admin/_admin/regions/$id/insight/reports')({ component: FieldReportsTab })

const shortCode = (id: string) => id.toUpperCase().replace('_', '-').split('-').slice(1).join('-')

function FieldReportsTab() {
  const regionId = Route.useParams().id
  const admin = useIsAdmin()
  const canWrite = useCanWrite()
  const [filterStatus, setFilterStatus] = useState('')
  const [source, setSource] = useState('')
  const [review, setReview] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [q, setQ] = useState('')
  const dq = useDebounced(q)
  const [agentId, setAgentId] = useState('')
  const [exporting, setExporting] = useState(false)
  const [creating, setCreating] = useState(false)
  const [viewing, setViewing] = useState<number | null>(null)

  const filters = { region_id: regionId, filter_status: filterStatus || undefined, source: source || undefined, review_status: review || undefined, date_from: from || undefined, date_to: to || undefined, q: dq || undefined, agent_id: agentId ? Number(agentId) : undefined }
  const reports = useFieldReports({ ...filters, limit: 100 })
  const agents = useAgents({ region_id: regionId, active: true })
  const review$ = useReviewFieldReport()
  const create = useCreateFieldReport()
  const items: FieldReport[] = reports.data?.items ?? []
  const count = (s: string) => items.filter((r) => r.filter_status === s).length

  const exportCsv = async () => {
    setExporting(true)
    try { await downloadFile(fieldReportsExportPath, { ...filters, format: 'csv' }, `field-reports-${regionId}.csv`); notify.success('CSV export ready') } catch (e) { notify.error(errorMessage(e)) } finally { setExporting(false) }
  }

  return (
    <div className="space-y-6 pb-10">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[['Reports in view', reports.data?.total ?? 0, ''], ['Accepted', count('accepted'), 'var(--hs-success-fg)'], ['To review', count('flagged'), 'var(--hs-warning-fg)'], ['Rejected', count('rejected'), 'var(--hs-danger-fg)']].map(([label, value, color]) => (
          <div key={String(label)} className="hs-card p-4">
            <p className="text-xs" style={{ color: 'var(--hs-text-3)' }}>{label}</p>
            <p className="mt-1 text-2xl font-bold" style={{ color: color ? String(color) : 'var(--hs-text)' }}>{value}</p>
          </div>
        ))}
      </div>

      {admin && <SmsSimulator regionId={regionId} agents={agents.data?.items ?? []} />}

      <Panel
        title={`Field reports (${reports.data?.total ?? 0})`}
        actions={
          <div className="flex gap-2">
            {canWrite && <Button onClick={() => setCreating(true)}><ClipboardPlus size={14} /> New report</Button>}
            <Button variant="secondary" loading={exporting} onClick={exportCsv}><Download size={14} /> Export CSV</Button>
          </div>
        }
      >
        <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-7">
          <Field label="Filter result"><select className={inputClass} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}><option value="">All</option><option value="accepted">Accepted</option><option value="flagged">To review</option><option value="rejected">Rejected</option></select></Field>
          <Field label="Source"><select className={inputClass} value={source} onChange={(e) => setSource(e.target.value)}><option value="">All</option><option value="SMS">SMS</option><option value="WEB">Web form</option></select></Field>
          <Field label="Review"><select className={inputClass} value={review} onChange={(e) => setReview(e.target.value)}><option value="">All</option><option value="pending">Pending</option><option value="reviewed">Reviewed</option><option value="resolved">Resolved</option></select></Field>
          <Field label="Agent"><select className={inputClass} value={agentId} onChange={(e) => setAgentId(e.target.value)}><option value="">All</option>{(agents.data?.items ?? []).map((a) => <option key={a.id} value={a.id}>{a.full_name}</option>)}</select></Field>
          <Field label="From"><input type="date" className={inputClass} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="To"><input type="date" className={inputClass} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
          <Field label="Search"><input className={inputClass} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Facility, village, agent" /></Field>
        </div>
        {reports.isLoading && <Loading />}
        {reports.isError && <Notice tone="danger">{errorMessage(reports.error)}</Notice>}
        {reports.data && items.length === 0 && <EmptyState title="No report matches these filters" hint="Reports arrive by SMS or through the report form." />}
        {items.length > 0 && (
          <Table columns={['Period', 'Place', 'Agent', 'Tests', 'Confirmed', 'Severe', 'Deaths', 'Signals', 'Check result', 'Review', '']} minWidth={1100}>
            {items.map((r) => (
              <tr key={r.id}>
                <td>{fmtDate(r.report_date)}<div className="text-[11px]" style={{ color: 'var(--hs-text-3)' }}>Week {r.iso_week}{r.report_type === 'event' ? ' - event' : ''}</div></td>
                <td>{r.facility ?? r.village ?? '-'}{r.facility && r.village && <div className="text-[11px]" style={{ color: 'var(--hs-text-3)' }}>{r.village}</div>}</td>
                <td>{r.agent_name ?? r.sender_phone ?? 'Unknown'}<div className="text-[11px]" style={{ color: 'var(--hs-text-3)' }}>{r.source === 'SMS' ? 'SMS' : 'Web form'}</div></td>
                <td>{r.tests_done ?? '-'}</td>
                <td>{r.cases_confirmed ?? '-'}</td>
                <td>{r.severe_cases ?? '-'}</td>
                <td>{r.deaths ?? '-'}</td>
                <td>
                  <div className="flex flex-wrap gap-1">
                    {r.stockouts.length > 0 && <Pill tone="warning">{r.stockouts.length} stock-out{r.stockouts.length > 1 ? 's' : ''}</Pill>}
                    {r.cases_listed > 0 && <Pill>{r.cases_listed} case{r.cases_listed > 1 ? 's' : ''}</Pill>}
                    {r.sam_cases !== null && r.sam_cases > 0 && <Pill tone="danger">{r.sam_cases} SAM</Pill>}
                  </div>
                </td>
                <td><Pill tone={filterTone(r.filter_status)}>{r.filter_status === 'flagged' ? 'to review' : r.filter_status}</Pill>{r.filter_reason && <div className="mt-1 max-w-[220px] text-[11px]" style={{ color: 'var(--hs-text-3)' }}>{r.filter_reason}</div>}</td>
                <td>
                  {canWrite ? (
                    <select aria-label="Review status" className="rounded border bg-transparent px-1.5 py-1 text-xs" value={r.review_status} disabled={review$.isPending} onChange={(e) => review$.mutate({ id: r.id, status: e.target.value })}>
                      <option value="pending">Pending</option><option value="reviewed">Reviewed</option><option value="resolved">Resolved</option>
                    </select>
                  ) : r.review_status}
                </td>
                <td><Button variant="secondary" size="sm" onClick={() => setViewing(r.id)}>View</Button></td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>

      <ReportDialog id={viewing} onClose={() => setViewing(null)} />

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="max-h-[92vh] max-w-6xl overflow-y-auto">
          <DialogHeader><DialogTitle>New field report</DialogTitle><DialogDescription>Use this form when a report did not arrive by SMS. The same automatic checks apply.</DialogDescription></DialogHeader>
          <ReportForm regionId={regionId} agents={agents.data?.items ?? []} onSubmit={(body) => create.mutateAsync(body)} onSubmitted={(r) => { if (r.filter_status !== 'rejected') { notify.success('Report recorded'); setCreating(false) } }} />
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SmsSimulator({ regionId, agents }: { regionId: string; agents: Array<{ id: number; full_name: string; phone?: string }> }) {
  const [phone, setPhone] = useState('')
  const [text, setText] = useState(`${shortCode(regionId)} 12 40 1`)
  const [reply, setReply] = useState(false)
  const sim = useSimulateSms()
  const name = REGIONS.find((r) => r.id === regionId)?.name ?? regionId
  return (
    <Panel title="Incoming SMS simulator (administrators)">
      <p className="mb-4 text-xs" style={{ color: 'var(--hs-text-3)' }}>
        Reproduces what happens when an agent texts a report: the message is parsed, checked and stored. Format: REGION CASES TESTS DEATHS, for example &quot;{shortCode(regionId)} 12 40 1&quot; for {name}.
      </p>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Field label="Sender phone"><input list="agent-phones" className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="034 12 345 67" /></Field>
        <datalist id="agent-phones">{agents.filter((a) => a.phone).map((a) => <option key={a.id} value={a.phone}>{a.full_name}</option>)}</datalist>
        <Field label="Message"><input className={inputClass} value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <label className="flex items-end gap-2 pb-2 text-xs" style={{ color: 'var(--hs-text-3)' }}><input type="checkbox" checked={reply} onChange={(e) => setReply(e.target.checked)} /> Send the acknowledgement SMS</label>
      </div>
      {sim.isError && <div className="mt-3"><Notice tone="danger">{errorMessage(sim.error)}</Notice></div>}
      {sim.data && (
        <div className="mt-3 space-y-2">
          <Notice tone={sim.data.result.filter_status === 'accepted' ? 'success' : sim.data.result.filter_status === 'flagged' ? 'warning' : 'danger'}>
            Decision: {sim.data.result.filter_status}{sim.data.result.filter_reason ? ` - ${sim.data.result.filter_reason}` : ''}
          </Notice>
          {sim.data.reply_text && <p className="text-xs" style={{ color: 'var(--hs-text-3)' }}>Reply to the agent: {sim.data.reply_text}{reply ? (sim.data.reply_sent ? ' (sent)' : ' (not sent)') : ''}</p>}
        </div>
      )}
      <div className="mt-4"><Button onClick={() => sim.mutate({ phone, text, send_reply: reply })} loading={sim.isPending} disabled={phone.length < 9 || text.trim().length === 0}>Process message</Button></div>
    </Panel>
  )
}
