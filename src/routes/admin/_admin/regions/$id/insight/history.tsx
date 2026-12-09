import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { CloudRain, Droplets, Thermometer } from 'lucide-react'
import { useClimateHistory } from '#/hooks/use-fieldops'
import { BarSeries, TrendChart } from '#/components/fieldops/charts'
import { EmptyState, Loading, Notice, Panel, Segmented, StatCard, errorMessage } from '#/components/fieldops/ui'

export const Route = createFileRoute('/admin/_admin/regions/$id/insight/history')({ component: ClimateHistory })

type Range = '14' | '30' | '90'
const short = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

function ClimateHistory() {
  const regionId = Route.useParams().id
  const [range, setRange] = useState<Range>('30')
  const history = useClimateHistory(regionId, Number(range))
  const records = history.data?.records ?? []
  const total = records.reduce((n, r) => n + (r.precipitation_mm ?? 0), 0)
  const mean = records.length ? records.reduce((n, r) => n + r.temp_mean_c, 0) / records.length : null
  const humidity = records.filter((r) => r.humidity_pct !== null)
  const meanHumidity = humidity.length ? humidity.reduce((n, r) => n + (r.humidity_pct ?? 0), 0) / humidity.length : null
  const labels = records.map((r) => short(r.date))

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm" style={{ color: 'var(--hs-text-3)' }}>Daily observations at the regional capital, from satellite reanalysis.</p>
        <Segmented<Range> label="Period" value={range} onChange={setRange} options={[{ value: '14', label: '14 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }]} />
      </div>

      {history.isLoading && <Loading label="Loading observations" rows={4} />}
      {history.isError && <Notice tone="warning">Climate history is unavailable: {errorMessage(history.error)}</Notice>}
      {history.data && records.length === 0 && <Panel><EmptyState title="No observation returned for this period" hint="Try a different period." /></Panel>}

      {records.length > 0 && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard icon={<Thermometer size={18} />} label="Mean temperature" value={mean === null ? '-' : `${mean.toFixed(1)}°C`} />
            <StatCard icon={<CloudRain size={18} />} label="Total rainfall" value={`${total.toFixed(0)} mm`} hint={`${records.length} observation days`} />
            <StatCard icon={<Droplets size={18} />} label="Mean humidity" value={meanHumidity === null ? '-' : `${meanHumidity.toFixed(0)}%`} />
          </div>
          <Panel title="Temperature">
            <TrendChart
              ariaLabel="Daily minimum, mean and maximum temperature"
              labels={labels}
              zeroBased={false}
              format={(v) => `${Math.round(v)}°`}
              series={[
                { name: 'Maximum', color: 'var(--lv-ROUGE)', values: records.map((r) => r.temp_max_c) },
                { name: 'Mean', color: 'var(--hs-accent)', values: records.map((r) => r.temp_mean_c) },
                { name: 'Minimum', color: 'var(--lv-VERT)', values: records.map((r) => r.temp_min_c) },
              ]}
            />
          </Panel>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Panel title="Daily rainfall (mm)">
              <BarSeries ariaLabel="Daily rainfall in millimetres" labels={labels} values={records.map((r) => r.precipitation_mm)} format={(v) => `${v.toFixed(1)} mm`} />
            </Panel>
            <Panel title="Relative humidity">
              <TrendChart ariaLabel="Daily relative humidity" labels={labels} zeroBased={false} format={(v) => `${Math.round(v)}%`} series={[{ name: 'Humidity', color: 'var(--hs-accent)', values: records.map((r) => r.humidity_pct) }]} />
            </Panel>
          </div>
          <p className="text-xs" style={{ color: 'var(--hs-text-3)' }}>Source: {history.data?.source}. Available with a delay of about three days.</p>
        </>
      )}
    </div>
  )
}
