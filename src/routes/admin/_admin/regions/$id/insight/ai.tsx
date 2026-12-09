import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { AlertTriangle, Send, TrendingUp, Utensils } from 'lucide-react'
import { useCurrentWeather } from '#/hooks/use-weather'
import { useMalariaWeeklyTrend } from '#/hooks/use-malaria'
import { useForecast, useRecipes, useRegionStatus } from '#/hooks/use-fieldops'
import { DispatchModal } from '#/components/fieldops/DispatchModal'
import { SmsText } from '#/components/fieldops/SmsText'
import { BarSeries } from '#/components/fieldops/charts'
import { MalariaCard, NutritionCard, PredictionHistory } from '#/components/fieldops/prediction'
import { CurrentConditions, ForecastStrip } from '#/components/fieldops/region'
import { Button, EmptyState, LevelBadge, Loading, Notice, Panel, Pill, errorMessage, fmtDate, fmtDateTime, useIsAdmin } from '#/components/fieldops/ui'
import { regionLabel } from '#/components/fieldops/regions'
import type { Kind, Level } from '#/lib/api/fieldops'

export const Route = createFileRoute('/admin/_admin/regions/$id/insight/ai')({ component: RegionAi })

function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-lg font-bold" style={{ color: 'var(--hs-text)' }}>{title}</h2>
      {hint && <p className="mt-0.5 text-sm" style={{ color: 'var(--hs-text-3)' }}>{hint}</p>}
    </div>
  )
}

function RegionAi() {
  const regionId = Route.useParams().id
  const name = regionLabel(regionId)
  const status = useRegionStatus(regionId)
  const weather = useCurrentWeather(regionId)
  const forecast = useForecast(regionId, 7)
  const trend = useMalariaWeeklyTrend(regionId, 8)
  const recipes = useRecipes({ region_id: regionId, limit: 3 })
  const admin = useIsAdmin()
  const [modal, setModal] = useState<{ kind: Kind; level: Level; alertId?: number | null } | null>(null)

  const s = status.data
  const lastRun = s?.malaria?.created_at ?? s?.nutrition?.created_at
  const weekly: Array<{ label: string; value: number }> = (trend.data?.data ?? []).slice(-8).map((d: any, i: number) => ({ label: `W${d.semaine_epidemio ?? i + 1}`, value: d.cas_confirmes ?? 0 }))

  return (
    <div className="space-y-10 pb-10">
      <section>
        <SectionTitle
          title="Prediction results"
          hint={`Malaria is predicted for the current week and malnutrition 14 days ahead. Both are recomputed at every prediction run${lastRun ? `, the last one on ${fmtDateTime(lastRun)}` : ''}.`}
        />
        {status.isLoading && <Loading label="Loading the predictions" rows={4} />}
        {status.isError && <Notice tone="danger">{errorMessage(status.error)}</Notice>}
        {s && (
          <div className="grid items-stretch gap-5 xl:grid-cols-2">
            <MalariaCard snap={s.malaria} />
            <NutritionCard snap={s.nutrition} />
          </div>
        )}
      </section>

      {s && <PredictionHistory malaria={s.history?.malaria ?? []} nutrition={s.history?.nutrition ?? []} />}

      <section>
        <SectionTitle title="Climate behind the results" hint="The weather of the region feeds both models. This is the situation today and in the coming days." />
        <div className="space-y-5">
          <CurrentConditions weather={weather.data} loading={weather.isLoading} error={weather.error} />
          <Panel title="7-day forecast" description="Daily extremes, rainfall and chance of rain" actions={forecast.data && <span className="text-xs" style={{ color: 'var(--hs-text-3)' }}>Source: {forecast.data.source}</span>}>
            {forecast.isLoading && <Loading label="Loading the forecast" rows={2} />}
            {forecast.isError && <Notice tone="warning">Forecast unavailable: {errorMessage(forecast.error)}</Notice>}
            {forecast.data && (
              <div className="space-y-3">
                {forecast.data.flags.length > 0 && (
                  <Notice tone="danger">
                    <AlertTriangle className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                    {forecast.data.flags.map((f) => `${f.type.replace('_', ' ')} on ${fmtDate(f.date)}`).join(' | ')}
                  </Notice>
                )}
                <ForecastStrip days={forecast.data.days} />
              </div>
            )}
          </Panel>
        </div>
      </section>

      <Panel title="Confirmed malaria cases" icon={<TrendingUp className="h-4 w-4" aria-hidden="true" />} description="Observed cases, from accepted field reports and imported data">
        <div className="grid gap-6 md:grid-cols-[12rem_1fr]">
          <div>
            <p className="hs-kpi-value">{trend.data?.total_cas_periode ?? '-'}</p>
            <p className="mt-2 text-xs" style={{ color: 'var(--hs-text-3)' }}>confirmed cases over the period</p>
          </div>
          {weekly.length > 0 ? (
            <BarSeries ariaLabel="Confirmed malaria cases per week" labels={weekly.map((w) => w.label)} values={weekly.map((w) => w.value)} height={150} />
          ) : <p className="self-center text-sm" style={{ color: 'var(--hs-text-3)' }}>No weekly case data yet. Accepted field reports feed this chart.</p>}
        </div>
      </Panel>

      <Panel title="Alerts and SMS to field agents" icon={<Send className="h-4 w-4" aria-hidden="true" />}
        actions={admin ? <Button variant="secondary" onClick={() => setModal({ kind: 'malaria', level: (s?.malaria?.level ?? 'ORANGE') as Level })}>Compose a manual alert</Button> : undefined}>
        {!admin && <div className="mb-3"><Notice tone="info">Only administrators can send SMS alerts.</Notice></div>}
        {s && s.alerts.length === 0 && <EmptyState title="No open alert for this region" hint="An alert is created automatically when the malaria or nutrition level becomes high or very high." />}
        <ul className="hs-divide">
          {s?.alerts.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm">
              <div><p className="font-semibold" style={{ color: 'var(--hs-text)' }}>{a.headline}</p><p className="text-xs" style={{ color: 'var(--hs-text-3)' }}>Updated {fmtDateTime(a.updated_at)}</p></div>
              <div className="flex items-center gap-2">
                <LevelBadge level={a.level} />
                <Pill tone={a.status === 'dispatched' ? 'success' : 'warning'}>{a.status === 'dispatched' ? 'Sent' : 'To send'}</Pill>
                {admin && <Button size="sm" onClick={() => setModal({ kind: a.kind, level: a.level, alertId: a.id })}>Prepare SMS</Button>}
              </div>
            </li>
          ))}
        </ul>
        {s && s.recent_dispatches.length > 0 && (
          <div className="mt-5">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--hs-text-3)' }}>Latest messages sent</p>
            <ul className="space-y-2">
              {s.recent_dispatches.map((d) => (
                <li key={d.id} className="hs-inset p-3 text-xs" style={{ color: 'var(--hs-text-3)' }}>
                  <p className="mb-1">{fmtDateTime(d.created_at)} - {d.delivered}/{d.recipients} delivered - by {d.sent_by ?? 'system'}</p>
                  <p style={{ color: 'var(--hs-text)' }}><SmsText message={d.message} /></p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Panel>

      <Panel title="Recipes" icon={<Utensils className="h-4 w-4" aria-hidden="true" />}
        actions={<Link to={`/admin/regions/${regionId}/insight/recipes`} className="text-sm font-semibold" style={{ color: 'var(--hs-accent)' }}>Open all recipes</Link>}>
        {recipes.data?.items.length === 0 && <EmptyState title="No recipe generated for this region yet" hint="Open the Recipes tab to generate the first ones." />}
        <ul className="hs-divide">
          {recipes.data?.items.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div><p className="text-sm font-semibold" style={{ color: 'var(--hs-text)' }}>{r.name}</p><p className="text-xs" style={{ color: 'var(--hs-text-3)' }}>{fmtDate(r.created_at)}</p></div>
              {r.sent_count > 0 ? <Pill tone="success">Sent to {r.sent_count} agent{r.sent_count > 1 ? 's' : ''}</Pill> : <Pill tone="neutral">Not sent</Pill>}
            </li>
          ))}
        </ul>
      </Panel>

      {modal && <DispatchModal regionId={regionId} regionName={name} initial={modal} onClose={() => setModal(null)} />}
    </div>
  )
}
