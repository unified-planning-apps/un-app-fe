import { useMemo, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { AlertTriangle, CloudRain, Droplets, RefreshCw, Thermometer } from 'lucide-react'
import { useActiveWeatherAnomalies, useNationalWeatherSummary } from '#/hooks/use-weather'
import { getRegionName } from '#/lib/regions'
import { ErrorState } from '#/components/ui-states'
import { Button, EmptyState, Loading, PageHeader, Panel, Pill, SearchInput, Segmented, StatCard, fmtDateTime, type Tone } from '#/components/fieldops/ui'

export const Route = createFileRoute('/admin/_admin/weather/')({
  component: RouteComponent,
})

const ANOMALY_LABELS: Record<string, string> = {
  chaleur_extreme: 'Extreme heat',
  secheresse: 'Drought',
  inondation: 'Flooding',
  cyclone: 'Cyclone',
}
const SEVERITY: Record<string, { tone: Tone; label: string }> = {
  faible: { tone: 'info', label: 'Low' },
  moderee: { tone: 'warning', label: 'Moderate' },
  severe: { tone: 'danger', label: 'Severe' },
  extreme: { tone: 'danger', label: 'Extreme' },
}

type Sort = 'name' | 'temperature' | 'rainfall'

type Row = NonNullable<ReturnType<typeof useNationalWeatherSummary>['data']>['regions'][number]
type Observed = Row & { temperature_c: number; precipitations_mm: number; humidite_pct: number }
const hasData = (r: Row): r is Observed => !r.erreur && r.temperature_c !== undefined && r.precipitations_mm !== undefined && r.humidite_pct !== undefined

function RouteComponent() {
  const summary = useNationalWeatherSummary()
  const anomalies = useActiveWeatherAnomalies()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('name')

  const regions = useMemo(() => summary.data?.regions ?? [], [summary.data])
  const valid = useMemo(() => regions.filter(hasData), [regions])
  const hottest = valid.reduce<(typeof valid)[number] | null>((best, r) => (best === null || r.temperature_c > best.temperature_c ? r : best), null)
  const wettest = valid.reduce<(typeof valid)[number] | null>((best, r) => (best === null || r.precipitations_mm > best.precipitations_mm ? r : best), null)
  const mean = valid.length ? valid.reduce((n, r) => n + r.temperature_c, 0) / valid.length : null

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = regions.filter((r) => r.region_name.toLowerCase().includes(q))
    if (sort === 'temperature') return [...list].sort((a, b) => (b.temperature_c ?? -99) - (a.temperature_c ?? -99))
    if (sort === 'rainfall') return [...list].sort((a, b) => (b.precipitations_mm ?? -1) - (a.precipitations_mm ?? -1))
    return [...list].sort((a, b) => a.region_name.localeCompare(b.region_name))
  }, [regions, query, sort])

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="National Weather"
        subtitle={`Current conditions across Madagascar's ${regions.length || 23} regions${summary.dataUpdatedAt ? `, updated ${fmtDateTime(new Date(summary.dataUpdatedAt).toISOString())}` : ''}`}
        actions={
          <Button variant="secondary" onClick={() => summary.refetch()} loading={summary.isFetching}>
            <RefreshCw size={15} aria-hidden="true" /> Refresh
          </Button>
        }
      />

      {summary.isLoading && <Loading label="Loading current conditions" rows={5} />}
      {summary.isError && (
        <Panel>
          <ErrorState title="National weather is unavailable" description="The weather service did not respond. Check that the API is running, then retry." onRetry={() => summary.refetch()} />
        </Panel>
      )}

      {summary.data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard icon={<Thermometer size={18} />} tone="danger" label="Hottest region" value={hottest ? `${hottest.temperature_c}°C` : '-'} hint={hottest?.region_name} />
            <StatCard icon={<CloudRain size={18} />} label="Highest rainfall" value={wettest ? `${wettest.precipitations_mm} mm` : '-'} hint={wettest?.region_name} />
            <StatCard icon={<Thermometer size={18} />} tone="success" label="National mean temperature" value={mean === null ? '-' : `${mean.toFixed(1)}°C`} hint={`${valid.length} of ${regions.length} regions reporting`} />
          </div>

          {anomalies.data && anomalies.data.length > 0 && (
            <Panel title="Active climate anomalies" icon={<AlertTriangle size={16} style={{ color: 'var(--hs-danger-fg)' }} aria-hidden="true" />} flush>
              <ul className="hs-divide">
                {anomalies.data.map((a, i) => {
                  const sev = SEVERITY[a.severite] ?? SEVERITY.moderee
                  return (
                    <li key={`${a.region_id}-${i}`} className="flex flex-wrap items-start gap-3 px-5 py-3.5">
                      <Pill tone={sev.tone}>{ANOMALY_LABELS[a.type_anomalie] ?? a.type_anomalie}</Pill>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold" style={{ color: 'var(--hs-text)' }}>{getRegionName(a.region_id)} <span className="font-normal" style={{ color: 'var(--hs-text-3)' }}>({sev.label})</span></p>
                        <p className="text-xs" style={{ color: 'var(--hs-text-3)' }}>{a.description}</p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </Panel>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="w-full sm:w-72"><SearchInput value={query} onChange={setQuery} placeholder="Find a region" label="Find a region" /></div>
            <Segmented<Sort> label="Sort regions" value={sort} onChange={setSort} options={[{ value: 'name', label: 'Name' }, { value: 'temperature', label: 'Hottest' }, { value: 'rainfall', label: 'Rainfall' }]} />
          </div>

          {shown.length === 0 ? (
            <Panel><EmptyState title="No region found" hint="Try another name." /></Panel>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {shown.map((r) => (
                <Link key={r.region_id} to="/admin/regions/$id/insight/ai" params={{ id: r.region_id }} className="hs-card block p-4 transition-shadow hover:shadow-md">
                  <p className="truncate text-sm font-semibold" style={{ color: 'var(--hs-text)' }}>{r.region_name}</p>
                  {!hasData(r) ? (
                    <p className="mt-3 text-xs" style={{ color: 'var(--hs-text-3)' }}>Data unavailable</p>
                  ) : (
                    <>
                      <p className="mt-2 text-3xl font-bold leading-none" style={{ color: 'var(--hs-text)' }}>{r.temperature_c}°C</p>
                      <div className="mt-4 space-y-2.5">
                        <div>
                          <div className="mb-1 flex items-center justify-between text-xs" style={{ color: 'var(--hs-text-3)' }}>
                            <span className="flex items-center gap-1"><Droplets size={12} aria-hidden="true" /> Humidity</span><span>{r.humidite_pct}%</span>
                          </div>
                          <div className="hs-bar-track"><div className="hs-bar-fill" style={{ width: `${Math.min(100, r.humidite_pct)}%`, background: 'var(--hs-accent)' }} /></div>
                        </div>
                        <p className="flex items-center justify-between text-xs" style={{ color: 'var(--hs-text-3)' }}>
                          <span className="flex items-center gap-1"><CloudRain size={12} aria-hidden="true" /> Rainfall</span><span>{r.precipitations_mm} mm</span>
                        </p>
                      </div>
                    </>
                  )}
                </Link>
              ))}
            </div>
          )}
          {summary.data.source && <p className="text-xs" style={{ color: 'var(--hs-text-3)' }}>Source: {summary.data.source}</p>}
        </>
      )}
    </div>
  )
}
