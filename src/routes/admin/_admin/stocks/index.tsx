import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { useRegionStock, useSaveStock, useStockSummary } from '#/hooks/use-fieldops'
import { regionOptions } from '#/components/fieldops/regions'
import { Button, Field, Loading, Notice, PageHeader, Panel, Pill, Table, errorMessage, fmtDateTime, inputClass, useCanWrite } from '#/components/fieldops/ui'

export const Route = createFileRoute('/admin/_admin/stocks/')({ component: StocksPage })

const STATUS: Record<string, { tone: 'success' | 'warning' | 'danger' | 'neutral'; label: string }> = {
  adequate: { tone: 'success', label: 'Adequate' }, low: { tone: 'warning', label: 'Low' }, critical: { tone: 'danger', label: 'Critical' },
  unknown: { tone: 'neutral', label: 'Unknown' }, no_data: { tone: 'neutral', label: 'No inventory recorded' },
}
const days = (v: number | null) => (v === null ? '-' : `${v.toFixed(1)} days`)

function StocksPage() {
  const canWrite = useCanWrite()
  const [region, setRegion] = useState('MDG-SOF')
  const stock = useRegionStock(region)
  const summary = useStockSummary()
  const save = useSaveStock()
  const [values, setValues] = useState<Record<string, string>>({})

  useEffect(() => {
    if (stock.data) setValues(Object.fromEntries(stock.data.items.map((i) => [i.code, String(i.quantity)])))
  }, [stock.data])

  const submit = () =>
    save.mutate({ regionId: region, quantities: Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Number(v || 0)])) })
  const s = stock.data
  const sam = (STATUS[s?.sam_status ?? 'no_data'] ?? STATUS.unknown)
  const mam = (STATUS[s?.mam_status ?? 'no_data'] ?? STATUS.unknown)

  return (
    <div className="space-y-6 pb-10">
      <PageHeader title="Humanitarian Stocks" subtitle="Therapeutic food and micronutrient inventory by region, with an estimate of treatment coverage" />
      <Notice tone="info">
        This section tracks how many therapeutic food sachets (RUTF, RUSF) and supplements are on hand in each region. The platform compares them with the number of children expected to need treatment, based on the predicted malnutrition rates, to estimate how many days of treatment the stock covers.
      </Notice>

      <Panel title="Regional inventory" actions={
        <select className={`${inputClass} !w-56`} value={region} onChange={(e) => setRegion(e.target.value)}>{regionOptions().map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
      }>
        {stock.isLoading && <Loading />}
        {stock.isError && <Notice tone="danger">{errorMessage(stock.error)}</Notice>}
        {s && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div>
              <div className="grid grid-cols-2 gap-3">
                {s.items.map((item) => (
                  <Field key={item.code} label={`${item.label} (${item.unit})`}>
                    <input type="number" min={0} className={inputClass} disabled={!canWrite} value={values[item.code] ?? ''} onChange={(e) => setValues({ ...values, [item.code]: e.target.value })} />
                  </Field>
                ))}
              </div>
              {canWrite && <div className="mt-4 flex items-center gap-3"><Button loading={save.isPending} onClick={submit}>Save inventory</Button>{save.isSuccess && <span className="text-xs" style={{ color: '#15803d' }}>Inventory saved</span>}</div>}
              {save.isError && <div className="mt-3"><Notice tone="danger">{errorMessage(save.error)}</Notice></div>}
              {s.items.some((i) => i.updated_at) && <p className="mt-3 text-[11px]" style={{ color: 'var(--texte-gray)' }}>Last update: {fmtDateTime(s.items.find((i) => i.updated_at)?.updated_at)} by {s.items.find((i) => i.updated_by)?.updated_by}</p>}
            </div>
            <div className="space-y-4">
              <div className="rounded-xl border p-4" style={{ borderColor: 'var(--stroke-dark)' }}>
                <p className="text-xs" style={{ color: 'var(--texte-gray)' }}>Severe acute malnutrition (RUTF) coverage</p>
                <div className="mt-1 flex items-center justify-between"><span className="text-2xl font-bold" style={{ color: 'var(--texte-extra-black)' }}>{days(s.sam_coverage_days)}</span><Pill tone={sam.tone}>{sam.label}</Pill></div>
                <p className="mt-1 text-xs" style={{ color: 'var(--texte-gray)' }}>Expected children: {s.expected_sam_children ?? 'not available'}</p>
              </div>
              <div className="rounded-xl border p-4" style={{ borderColor: 'var(--stroke-dark)' }}>
                <p className="text-xs" style={{ color: 'var(--texte-gray)' }}>Moderate acute malnutrition (RUSF) coverage</p>
                <div className="mt-1 flex items-center justify-between"><span className="text-2xl font-bold" style={{ color: 'var(--texte-extra-black)' }}>{days(s.mam_coverage_days)}</span><Pill tone={mam.tone}>{mam.label}</Pill></div>
                <p className="mt-1 text-xs" style={{ color: 'var(--texte-gray)' }}>Expected children: {s.expected_mam_children ?? 'not available'}</p>
              </div>
              {(s.expected_sam_children === null) && <Notice tone="warning">Coverage needs a nutrition prediction for this region. Run the predictions from the Dashboard.</Notice>}
              <p className="text-[11px]" style={{ color: 'var(--texte-gray)' }}>
                Planning assumptions: {Math.round(Number(s.assumptions.under5_share) * 100)}% of the population is under 5 years old; {String(s.assumptions.rutf_sachets_per_child_per_day)} RUTF and {String(s.assumptions.rusf_sachets_per_child_per_day)} RUSF sachet(s) per child per day. {String(s.assumptions.basis)}
              </p>
            </div>
          </div>
        )}
      </Panel>

      <Panel title="National overview">
        {summary.isLoading ? <Loading /> : (
          <Table columns={['Region', 'SAM coverage', 'MAM coverage', 'Status']} minWidth={520}>
            {summary.data?.items.map((r) => {
              const st = STATUS[r.sam_status] ?? STATUS.unknown
              return (
                <tr key={r.region_id} className="cursor-pointer" onClick={() => setRegion(r.region_id)}>
                  <td className="hs-strong">{r.name}</td><td>{days(r.sam_coverage_days)}</td><td>{days(r.mam_coverage_days)}</td><td><Pill tone={st.tone}>{st.label}</Pill></td>
                </tr>
              )
            })}
          </Table>
        )}
      </Panel>
    </div>
  )
}
