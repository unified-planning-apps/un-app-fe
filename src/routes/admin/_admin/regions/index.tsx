import { useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useRiskMap } from '#/hooks/use-fieldops'
import { PALETTES, RiskMap, regionColor, rampColor } from '#/components/fieldops/RiskMap'
import { EmptyState, LevelBadge, Loading, Notice, PageHeader, Panel, SearchInput, Segmented, errorMessage, pct } from '#/components/fieldops/ui'
import { LEVELS, LEVEL_LABEL, type MapLayer, type MapRegion } from '#/lib/api/fieldops'

export const Route = createFileRoute('/admin/_admin/regions/')({ component: RegionsPage })

const LAYERS: Array<{ value: MapLayer; label: string }> = [
  { value: 'combined', label: 'Overall' },
  { value: 'malaria', label: 'Malaria' },
  { value: 'nutrition', label: 'Nutrition' },
  { value: 'suitability', label: 'Climate' },
  { value: 'rainfall', label: 'Rainfall' },
  { value: 'temperature', label: 'Temperature' },
]

function metric(r: MapRegion, unit: string, digits: number): string {
  return r.value === null ? '-' : `${r.value.toFixed(digits)}${unit}`
}

function RegionsPage() {
  const [layer, setLayer] = useState<MapLayer>('combined')
  const [query, setQuery] = useState('')
  const map = useRiskMap(layer)
  const navigate = useNavigate()
  const regions: MapRegion[] = map.data?.regions ?? []
  const scale = map.data?.scale
  const climate = scale !== undefined && scale.kind !== 'risk'
  const digits = scale?.kind === 'suit' ? 0 : 1
  const computed = regions.some((r) => (climate ? r.value !== null : r.level))
  const missing = regions.filter((r) => r.covered && r.insufficient_data)

  const rank = (r: MapRegion) => (climate ? (r.value ?? -Infinity) : r.level ? LEVELS.indexOf(r.level) + (r.t ?? 0) : -1)
  const ranked = [...regions]
    .filter((r) => r.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => rank(b) - rank(a) || a.name.localeCompare(b.name))
  const counts = LEVELS.map((lv) => ({ lv, n: regions.filter((r) => r.level === lv).length }))
  const known = regions.filter((r) => r.value !== null)
  const highest = known.reduce<MapRegion | null>((a, r) => (a === null || (r.value ?? 0) > (a.value ?? 0) ? r : a), null)
  const lowest = known.reduce<MapRegion | null>((a, r) => (a === null || (r.value ?? 0) < (a.value ?? 0) ? r : a), null)
  const average = known.length ? known.reduce((s, r) => s + (r.value ?? 0), 0) / known.length : null

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Regions Map"
        subtitle={climate ? 'Recent weather by region. This is context, not a prediction.' : 'Risk level by region from the latest model run. Hover a region for its key figures, then open its analysis.'}
        actions={<Segmented<MapLayer> label="Map layer" value={layer} onChange={setLayer} options={LAYERS} />}
      />
      {map.isError && <Notice tone="danger">{errorMessage(map.error)}</Notice>}
      {map.isSuccess && !computed && <Notice tone="warning">{climate ? 'No weather data yet. Run the predictions from the Dashboard: the weather is read at the same time.' : 'No prediction has been computed yet. Run the predictions from the Dashboard to colour the map.'}</Notice>}
      {map.isSuccess && !climate && missing.length > 0 && (
        <Notice tone="warning">Weekly observations are missing for {missing.length} region{missing.length > 1 ? 's' : ''} ({missing.slice(0, 4).map((r) => r.name).join(', ')}{missing.length > 4 ? '...' : ''}). They are shown in grey rather than guessed.</Notice>
      )}
      {map.data?.climate_date && climate && <p className="text-xs" style={{ color: 'var(--hs-text-3)' }}>Weather observed until {map.data.climate_date} (Open-Meteo).</p>}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          {map.isLoading ? <Loading label="Loading the map" rows={5} /> : (
            <RiskMap regions={regions} scale={scale} height={560} onSelect={(r) => navigate({ to: '/admin/regions/$id/insight/ai', params: { id: r.region_id } })} />
          )}
        </Panel>

        <Panel title={climate ? 'Regions ranked by value' : 'Regions ranked by risk'} description={`${regions.length} regions`}>
          {climate ? (
            <div className="mb-4 grid grid-cols-3 gap-2">
              {[['Lowest', lowest], ['Average', null], ['Highest', highest]].map(([label, region]) => (
                <div key={String(label)} className="rounded-xl border p-2.5 text-center" style={{ borderColor: 'var(--hs-line)' }}>
                  <p className="text-base font-bold" style={{ color: 'var(--hs-text)' }}>{label === 'Average' ? (average === null ? '-' : `${average.toFixed(digits)}${scale?.unit ?? ''}`) : region ? metric(region as MapRegion, scale?.unit ?? '', digits) : '-'}</p>
                  <p className="truncate text-[11px] font-semibold" style={{ color: 'var(--hs-text-3)' }}>{label === 'Average' ? 'Average' : region ? (region as MapRegion).name : String(label)}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="mb-4 grid grid-cols-4 gap-2">
              {counts.map(({ lv, n }) => (
                <div key={lv} className="rounded-xl border p-2.5 text-center" style={{ borderColor: 'var(--hs-line)' }}>
                  <p className="text-lg font-bold" style={{ color: 'var(--hs-text)' }}>{n}</p>
                  <p className="text-[11px] font-semibold" style={{ color: `var(--lv-${lv}-fg)` }}>{LEVEL_LABEL[lv]}</p>
                </div>
              ))}
            </div>
          )}
          <div className="mb-3"><SearchInput value={query} onChange={setQuery} placeholder="Find a region" label="Find a region" /></div>
          {ranked.length === 0 ? <EmptyState title="No region found" hint="Try another name." /> : (
            <ul className="hs-divide max-h-[420px] overflow-y-auto">
              {ranked.map((r) => (
                <li key={r.region_id}>
                  <Link to="/admin/regions/$id/insight/ai" params={{ id: r.region_id }} className="block px-1 py-2.5 hover:bg-[var(--hs-surface-2)]">
                    <span className="flex items-center justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold" style={{ color: 'var(--hs-text)' }}>{r.name}</span>
                        <span className="block text-xs" style={{ color: 'var(--hs-text-3)' }}>
                          {r.covered === false ? 'No model coverage' : r.insufficient_data ? 'Not enough weekly data' : r.malaria_score !== null ? `Malaria ${pct(r.malaria_score)}` : 'Not computed'}
                          {r.gam_pct !== null ? ` | GAM ${r.gam_pct.toFixed(1)}%` : ''}
                        </span>
                      </span>
                      {climate ? <span className="text-sm font-bold" style={{ color: 'var(--hs-text)' }}>{metric(r, scale?.unit ?? '', digits)}</span> : <LevelBadge level={r.level} />}
                    </span>
                    {(climate ? r.t !== null : r.t !== null && r.level) && (
                      <span className="hs-bar mt-2 block" aria-hidden="true"><i style={{ width: `${Math.max(3, Math.round((r.t ?? 0) * 100))}%`, background: climate && scale ? rampColor(PALETTES[scale.kind as 'suit' | 'rain' | 'temp'], r.t ?? 0) : regionColor(r, scale) }} /></span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  )
}
