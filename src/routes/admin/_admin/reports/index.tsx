import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Download, Eye, FileText } from 'lucide-react'
import { useGenerateReport, useReportCenter, useReportContent } from '#/hooks/use-fieldops'
import { downloadFile, reportDownloadPath } from '#/lib/api/fieldops'
import { regionLabel, regionOptions } from '#/components/fieldops/regions'
import { Button, EmptyState, Field, Loading, Notice, PageHeader, Panel, Table, errorMessage, fmtDate, fmtDateTime, inputClass, useCanWrite, useDebounced } from '#/components/fieldops/ui'

export const Route = createFileRoute('/admin/_admin/reports/')({ component: ReportsPage })

function ReportsPage() {
  const canWrite = useCanWrite()
  const [type, setType] = useState('situation_combined')
  const [region, setRegion] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [fType, setFType] = useState('')
  const [fRegion, setFRegion] = useState('')
  const [fFrom, setFFrom] = useState('')
  const [fTo, setFTo] = useState('')
  const [fQ, setFQ] = useState('')
  const dq = useDebounced(fQ)
  const [open, setOpen] = useState<number | undefined>()
  const [busy, setBusy] = useState<string | null>(null)

  const list = useReportCenter({ report_type: fType || undefined, region_id: fRegion || undefined, date_from: fFrom || undefined, date_to: fTo || undefined, q: dq || undefined })
  const generate = useGenerateReport()
  const content = useReportContent(open)
  const types = list.data?.types ?? { situation_combined: 'Combined situation report', malaria_weekly: 'Malaria weekly report', nutrition_summary: 'Nutrition summary', field_reports: 'Field reports extract' }

  const download = async (id: number, format: 'pdf' | 'csv' | 'json') => {
    setBusy(`${id}-${format}`)
    try { await downloadFile(reportDownloadPath(id), { format }, `healthshield-report-${id}.${format}`) } finally { setBusy(null) }
  }

  return (
    <div className="space-y-6 pb-10">
      <PageHeader title="Reports" subtitle="Generate reports from platform data, then consult, filter and download them" />

      {canWrite && (
        <Panel title="Generate a report" icon={<FileText size={14} />}>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Field label="Report type"><select className={inputClass} value={type} onChange={(e) => setType(e.target.value)}>{Object.entries(types).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="Scope"><select className={inputClass} value={region} onChange={(e) => setRegion(e.target.value)}><option value="">National</option>{regionOptions().map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
            <Field label="Period start" hint="Default: 7 or 30 days"><input type="date" className={inputClass} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
            <Field label="Period end"><input type="date" className={inputClass} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
            <div className="flex items-end"><Button loading={generate.isPending} onClick={() => generate.mutate({ report_type: type, region_id: region || null, period_start: start || null, period_end: end || null }, { onSuccess: (r) => setOpen(r.id) })}>Generate</Button></div>
          </div>
          {generate.isError && <div className="mt-3"><Notice tone="danger">{errorMessage(generate.error)}</Notice></div>}
        </Panel>
      )}

      <Panel title={`Report history (${list.data?.total ?? 0})`}>
        <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
          <Field label="Type"><select className={inputClass} value={fType} onChange={(e) => setFType(e.target.value)}><option value="">All</option>{Object.entries(types).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Region"><select className={inputClass} value={fRegion} onChange={(e) => setFRegion(e.target.value)}><option value="">All</option>{regionOptions().map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
          <Field label="Generated from"><input type="date" className={inputClass} value={fFrom} onChange={(e) => setFFrom(e.target.value)} /></Field>
          <Field label="Generated to"><input type="date" className={inputClass} value={fTo} onChange={(e) => setFTo(e.target.value)} /></Field>
          <Field label="Search title"><input className={inputClass} value={fQ} onChange={(e) => setFQ(e.target.value)} /></Field>
        </div>
        {list.isLoading && <Loading />}
        {list.isError && <Notice tone="danger">{errorMessage(list.error)}</Notice>}
        {list.data && list.data.items.length === 0 && <EmptyState title="No report generated" hint="Generate your first report with the form above." />}
        {list.data && list.data.items.length > 0 && (
          <Table columns={['Generated', 'Title', 'Scope', 'Period', 'By', '']} minWidth={900}>
            {list.data.items.map((r) => (
              <tr key={r.id}>
                <td>{fmtDateTime(r.created_at)}</td>
                <td className="hs-strong">{types[r.report_type] ?? r.report_type}</td>
                <td>{r.region_id ? regionLabel(r.region_id) : 'National'}</td>
                <td>{fmtDate(r.period_start)} to {fmtDate(r.period_end)}</td>
                <td>{r.created_by ?? '-'}</td>
                <td>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => setOpen(open === r.id ? undefined : r.id)}><Eye size={14} /> {open === r.id ? 'Hide' : 'View'}</Button>
                    {(['pdf', 'csv', 'json'] as const).map((f) => <Button key={f} variant="secondary" loading={busy === `${r.id}-${f}`} onClick={() => download(r.id, f)}><Download size={14} /> {f.toUpperCase()}</Button>)}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>

      {open !== undefined && (
        <Panel title={content.data?.title ?? 'Report'}>
          {content.isLoading && <Loading />}
          {content.isError && <Notice tone="danger">{errorMessage(content.error)}</Notice>}
          {content.data && (
            <div className="space-y-6">
              <Notice tone="warning">{content.data.model_notice}</Notice>
              {content.data.sections.map((s) => (
                <div key={s.heading}>
                  <h3 className="mb-2 text-sm font-semibold" style={{ color: 'var(--texte-extra-black)' }}>{s.heading}</h3>
                  {s.table.rows.length === 0 ? <p className="text-xs" style={{ color: 'var(--texte-gray)' }}>No data for this period.</p> : (
                    <Table columns={s.table.columns} minWidth={600}>
                      {s.table.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}
                    </Table>
                  )}
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}
    </div>
  )
}
