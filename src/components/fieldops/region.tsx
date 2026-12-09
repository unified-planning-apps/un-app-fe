/**
 * src/components/fieldops/region.tsx
 * Region page building blocks: brand hero, current conditions, 7-day forecast.
 */
import { weatherDescription } from './labels'
import type { ReactNode } from 'react'
import { CloudRain, Cloud, Droplets, Thermometer, Wind } from 'lucide-react'
import type { WeatherCurrent } from '#/lib/schemas/weather'
import type { ForecastDay } from '#/lib/api/fieldops'
import { LevelBadge, Loading, Notice, Panel, errorMessage, timeAgo } from './ui'

/* Hero ------------------------------------------------------------------ */
export function RegionHero({
  name, capital, facts, malaria, nutrition, actions,
}: {
  name: string; capital?: string | null; facts: Array<{ label: string; value: string }>
  malaria?: string | null; nutrition?: string | null; actions?: ReactNode
}) {
  return (
    <section className="hs-hero p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-5">
        <div className="min-w-0">
          <p className="hs-hero-label">Region{capital ? ` | Capital ${capital}` : ''}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">{name}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="flex items-center gap-2"><span className="hs-hero-label">Malaria</span><LevelBadge level={malaria} onDark /></span>
            <span className="flex items-center gap-2"><span className="hs-hero-label">Nutrition</span><LevelBadge level={nutrition} onDark /></span>
          </div>
          {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
        </div>
        <dl className="grid grid-cols-2 gap-x-10 gap-y-3 sm:grid-cols-4">
          {facts.map((f) => (
            <div key={f.label}>
              <dt className="hs-hero-label">{f.label}</dt>
              <dd className="hs-num mt-0.5 text-base font-semibold text-white">{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

/* Current conditions ---------------------------------------------------- */
function Metric({ icon, label, value, unit, bar }: { icon: ReactNode; label: string; value: string | number; unit?: string; bar?: number }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--hs-text-3)' }}>{icon}{label}</div>
      <p className="hs-num mt-1.5 text-xl font-semibold leading-none" style={{ color: 'var(--hs-text)' }}>
        {value}
        {unit && <span className="ml-1 text-xs font-medium" style={{ color: 'var(--hs-text-3)' }}>{unit}</span>}
      </p>
      {bar !== undefined && (
        <div className="hs-bar-track mt-2.5" role="presentation">
          <div className="hs-bar-fill" style={{ width: `${Math.max(0, Math.min(100, bar))}%`, background: 'var(--hs-accent)' }} />
        </div>
      )}
    </div>
  )
}

export function CurrentConditions({ weather, loading, error }: { weather?: WeatherCurrent; loading: boolean; error?: unknown }) {
  return (
    <Panel
      title="Current conditions"
      flush
      actions={weather && <span className="hs-num text-xs" style={{ color: 'var(--hs-text-3)' }}>{weather.source} | {timeAgo(weather.horodatage)}</span>}
    >
      {loading && <div className="p-5"><Loading label="Loading current conditions" rows={2} /></div>}
      {!loading && Boolean(error) && <div className="p-5"><Notice tone="warning">Current conditions are unavailable: {errorMessage(error)}</Notice></div>}
      {weather && (
        <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,15rem)_1fr]">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--hs-text-3)' }}><Thermometer size={14} aria-hidden="true" /> Temperature</div>
            <p className="hs-num mt-2 text-5xl font-semibold leading-none tracking-tight" style={{ color: 'var(--hs-text)' }}>
              {Math.round(weather.temperature_c)}
              <span className="ml-0.5 align-top text-2xl font-medium" style={{ color: 'var(--hs-text-3)' }}>°C</span>
            </p>
            <p className="mt-2 text-sm capitalize" style={{ color: 'var(--hs-text-2)' }}>{weatherDescription(weather.description)}</p>
            <p className="hs-num mt-1 text-xs" style={{ color: 'var(--hs-text-3)' }}>Low {Math.round(weather.temperature_min_c)}° | High {Math.round(weather.temperature_max_c)}°</p>
          </div>
          <div className="hs-metrics grid-cols-2 xl:grid-cols-4">
            <Metric icon={<Droplets size={14} aria-hidden="true" />} label="Humidity" value={weather.humidite_pct} unit="%" bar={weather.humidite_pct} />
            <Metric icon={<Cloud size={14} aria-hidden="true" />} label="Cloud cover" value={weather.couverture_nuageuse_pct} unit="%" bar={weather.couverture_nuageuse_pct} />
            <Metric icon={<CloudRain size={14} aria-hidden="true" />} label="Rainfall" value={weather.precipitations_mm} unit="mm" />
            <Metric icon={<Wind size={14} aria-hidden="true" />} label="Wind" value={weather.vent_kmh} unit="km/h" />
          </div>
        </div>
      )}
    </Panel>
  )
}

/* Forecast -------------------------------------------------------------- */
export function ForecastStrip({ days }: { days: ForecastDay[] }) {
  return (
    <div className="hs-metrics grid-cols-2 sm:grid-cols-4 lg:grid-cols-7">
      {days.map((d, i) => {
        const date = new Date(d.date)
        return (
          <div key={d.date}>
            <p className="text-xs font-semibold" style={{ color: i === 0 ? 'var(--hs-accent)' : 'var(--hs-text)' }}>{i === 0 ? 'Today' : date.toLocaleDateString('en-GB', { weekday: 'short' })}</p>
            <p className="text-[11px]" style={{ color: 'var(--hs-text-3)' }}>{date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>
            <p className="hs-num mt-2.5 text-lg font-semibold leading-none" style={{ color: 'var(--hs-text)' }}>
              {d.temp_max_c === null ? '-' : `${Math.round(d.temp_max_c)}°`}
              <span className="ml-1 text-sm font-normal" style={{ color: 'var(--hs-text-3)' }}>{d.temp_min_c === null ? '' : `${Math.round(d.temp_min_c)}°`}</span>
            </p>
            <div className="hs-num mt-2.5 flex items-center justify-between text-[11px]" style={{ color: 'var(--hs-text-3)' }}>
              <span>{d.precipitation_mm === null ? '-' : `${d.precipitation_mm.toFixed(1)} mm`}</span>
              <span>{d.precipitation_probability_pct === null ? '' : `${Math.round(d.precipitation_probability_pct)}%`}</span>
            </div>
            <div className="hs-bar-track mt-1" role="presentation">
              <div className="hs-bar-fill" style={{ width: `${d.precipitation_probability_pct ?? 0}%`, background: 'var(--hs-accent)' }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
