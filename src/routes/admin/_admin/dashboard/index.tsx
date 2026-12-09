import { useEffect, useRef, useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Activity, Bell, Calendar, ClipboardList, Download, Play, Salad, Send, ShieldAlert, Users } from 'lucide-react'
import { useDashboardSummary, usePredictionStatus, useRiskMap, useRunPredictions } from '#/hooks/use-fieldops'
import { LEVELS, LEVEL_LABEL, downloadFile, fieldApi, reportDownloadPath } from '#/lib/api/fieldops'
import { RiskMap } from '#/components/fieldops/RiskMap'
import { CategoryBars, GaugeTicks, TrendChart } from '#/components/fieldops/charts'
import { Reveal } from '#/components/fieldops/motion'
import { regionLabel } from '#/components/fieldops/regions'
import { Button, EmptyState, KpiCard, Legend, LevelBadge, Loading, Notice, PageHeader, Panel, Pill, errorMessage, notify, pct, timeAgo, useCanWrite, useIsAdmin } from '#/components/fieldops/ui'

export const Route = createFileRoute('/admin/_admin/dashboard/')({ component: Dashboard })

const shortStamp = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const previousOf = (value: number, delta?: number | null) => (delta === undefined || delta === null ? null : value - delta)

function Dashboard() {
  const summary = useDashboardSummary()
  const status = usePredictionStatus()
  const run = useRunPredictions()
  const map = useRiskMap('combined')
  const navigate = useNavigate()
  const admin = useIsAdmin()
  const canWrite = useCanWrite()
  const [downloading, setDownloading] = useState(false)
  const current = status.data?.run
  const running = current?.status === 'running'
  const d = summary.data

  const previous = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (previous.current === 'running' && current && current.status !== 'running') {
      if (current.status === 'done') notify.success('Predictions completed')
      else notify.info(`Predictions completed with ${current.regions_failed} region(s) not computed`)
    }
    previous.current = current?.status
  }, [current])

  const start = () =>
    run.mutate(undefined, {
      onSuccess: (r) => notify.info(r.already_running ? 'A prediction run is already in progress' : 'Predictions started'),
      onError: (e) => notify.error(errorMessage(e)),
    })

  const downloadReport = async () => {
    setDownloading(true)
    try {
      const report = await fieldApi.generateReport({ report_type: 'situation_combined' })
      await downloadFile(reportDownloadPath(report.id), { format: 'pdf' }, `healthshield-situation-${new Date().toISOString().slice(0, 10)}.pdf`)
      notify.success('Report downloaded and saved in Reports')
    } catch (e) {
      notify.error(errorMessage(e))
    } finally {
      setDownloading(false)
    }
  }

  const history = d?.history ?? []
  const fr = d?.field_reports_7d
  const share = (n: number) => (fr && fr.total > 0 ? Math.round((100 * n) / fr.total) : 0)
  const coverage = d && d.regions_total > 0 ? (100 * d.regions_covered) / d.regions_total : 0
  const lastRun = current ? timeAgo(current.finished_at ?? current.started_at) : null

  const runButton = admin ? (
    <Button variant="secondary" onClick={start} loading={run.isPending || running}>
      <Play size={14} aria-hidden="true" /> {running ? 'Computing' : 'Run predictions'}
    </Button>
  ) : undefined

  return (
    <div className="space-y-5 pb-10">
      <PageHeader
        title="Dashboard"
        subtitle="Malaria and malnutrition risk in the 23 regions of Madagascar, from the latest model run."
        actions={
          <>
            {lastRun && (
              <span className="hs-badge !px-3 !py-2" data-tone="neutral" style={{ background: 'var(--hs-surface)', borderColor: 'var(--hs-line)' }}>
                <Calendar size={14} aria-hidden="true" /> Last run {lastRun}
              </span>
            )}
            {runButton}
            {canWrite && (
              <Button onClick={downloadReport} loading={downloading} title="Generates the national situation report as a PDF">
                <Download size={15} aria-hidden="true" /> Export report
              </Button>
            )}
          </>
        }
      />

      {running && current && (
        <Notice tone="info">
          <p className="font-semibold">Computing predictions: {current.regions_done} of {current.regions_total} regions</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full" style={{ background: 'color-mix(in srgb, currentColor 18%, transparent)' }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((100 * current.regions_done) / Math.max(current.regions_total, 1))}>
            <div className="h-full rounded-full" style={{ width: `${(100 * current.regions_done) / Math.max(current.regions_total, 1)}%`, background: 'currentColor' }} />
          </div>
        </Notice>
      )}
      {summary.isError && <Notice tone="danger">{errorMessage(summary.error)}</Notice>}
      {summary.isLoading && <Loading label="Loading the dashboard" rows={4} />}

      {d && !d.last_run && (
        <Panel>
          <EmptyState
            icon={<Activity size={20} />}
            title="No prediction has been computed yet"
            hint={admin ? 'Run the predictions to compute malaria and malnutrition risk for every region. It takes up to a minute.' : 'An administrator must run the predictions first.'}
            action={runButton}
          />
        </Panel>
      )}

      {d && d.last_run && fr && (
        <>
          {/* Row 1: four indicators */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Reveal delay={0}>
              <KpiCard
                title="High-risk regions (malaria)"
                icon={<ShieldAlert size={18} />}
                value={d.malaria_high_risk_regions}
                delta={d.deltas?.malaria_high}
                hint={previousOf(d.malaria_high_risk_regions, d.deltas?.malaria_high) !== null ? `vs. ${previousOf(d.malaria_high_risk_regions, d.deltas?.malaria_high)} in the previous run` : `${d.regions_covered} regions covered by the model`}
              />
            </Reveal>
            <Reveal delay={0.04}>
              <KpiCard
                title="Regions in nutritional crisis"
                icon={<Salad size={18} />}
                value={d.nutrition_crisis_regions}
                delta={d.deltas?.nutrition_crisis}
                hint={previousOf(d.nutrition_crisis_regions, d.deltas?.nutrition_crisis) !== null ? `vs. ${previousOf(d.nutrition_crisis_regions, d.deltas?.nutrition_crisis)} in the previous run` : 'GAM at or above the emergency threshold'}
              />
            </Reveal>
            <Reveal delay={0.08}>
              <KpiCard title="Open alerts" icon={<Bell size={18} />} value={d.alerts_open} to="/admin/alerts" hint={`${d.alerts.dispatched ?? 0} sent to agents`} />
            </Reveal>
            <Reveal delay={0.12}>
              <KpiCard title="Field reports (7 days)" icon={<ClipboardList size={18} />} value={fr.total} hint={`${fr.accepted} accepted, ${fr.flagged} to review, ${fr.rejected} rejected`} />
            </Reveal>
          </div>

          {/* Row 2: trend with field activity (2/3), level breakdown and coverage (1/3) */}
          <div className="grid items-stretch gap-4 xl:grid-cols-3">
            <Reveal delay={0.1} className="xl:col-span-2">
              <Panel fill title="Risk trend" description="Regions at high or very high risk, by prediction run" actions={history.length >= 2 ? <Legend items={[{ label: 'Malaria', color: 'var(--hs-accent)' }, { label: 'Nutrition', color: 'var(--lv-ORANGE)' }]} /> : undefined}>
                <div className="grid gap-6 md:grid-cols-[11rem_1fr]">
                  <div className="flex flex-col justify-center gap-4">
                    <div>
                      <p className="hs-kpi-value !text-[2.25rem]">{d.malaria_high_risk_regions}</p>
                      <p className="mt-1.5 text-xs" style={{ color: 'var(--hs-text-3)' }}>regions at high risk of malaria</p>
                    </div>
                    <div>
                      <p className="hs-kpi-value !text-[1.5rem]" style={{ color: 'var(--lv-ORANGE-fg)' }}>{d.nutrition_crisis_regions}</p>
                      <p className="mt-1.5 text-xs" style={{ color: 'var(--hs-text-3)' }}>regions in nutritional crisis</p>
                    </div>
                  </div>
                  {history.length < 2 ? (
                    <EmptyState icon={<Activity size={20} />} title="The trend appears after two prediction runs" hint="Each run adds a point. Running the predictions daily gives a readable curve." />
                  ) : (
                    <TrendChart
                      area
                      legend={false}
                      height={320}
                      ariaLabel="Regions at high or very high risk by prediction run"
                      labels={history.map((h) => shortStamp(h.at))}
                      format={(v) => String(Math.round(v))}
                      series={[
                        { name: 'Malaria', color: 'var(--hs-accent)', values: history.map((h) => h.malaria_high) },
                        { name: 'Nutrition', color: 'var(--lv-ORANGE)', values: history.map((h) => h.nutrition_crisis) },
                      ]}
                    />
                  )}
                </div>

                <div className="mt-5 rounded-2xl border p-4" style={{ borderColor: 'var(--hs-line)' }}>
                  <p className="mb-3 text-sm font-semibold" style={{ color: 'var(--hs-text)' }}>Field activity</p>
                  <div className="hs-trio">
                    {[
                      { label: 'Active agents', n: d.active_agents, icon: <Users size={16} />, color: 'var(--hs-accent)' },
                      { label: 'Reports, 7 days', n: fr.total, icon: <ClipboardList size={16} />, color: 'var(--lv-VERT)' },
                      { label: 'Alerts sent by SMS', n: d.alerts.dispatched ?? 0, icon: <Send size={16} />, color: 'var(--lv-ORANGE)' },
                    ].map((x) => (
                      <div key={x.label} className="hs-trio-item" style={{ ['--c' as string]: x.color }}>
                        <p className="flex items-center gap-2 text-lg font-bold hs-num" style={{ color: 'var(--hs-text)' }}><span style={{ color: x.color }} aria-hidden="true">{x.icon}</span>{x.n}</p>
                        <p className="mt-0.5 text-xs" style={{ color: 'var(--hs-text-3)' }}>{x.label}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </Panel>
            </Reveal>

            <div className="flex flex-col gap-4">
              <Reveal delay={0.14} className="flex-1">
                <Panel fill title="Regions by level" description="Latest run, both risks combined">
                  <CategoryBars
                    highlight={false}
                    height={190}
                    ariaLabel="Number of regions at each risk level"
                    items={LEVELS.map((lv) => ({ label: LEVEL_LABEL[lv], value: d.regions_by_level[lv], color: `var(--lv-${lv})` }))}
                  />
                </Panel>
              </Reveal>
              <Reveal delay={0.18} className="flex-1">
                <Panel fill title="Model coverage">
                  <GaugeTicks
                    value={coverage}
                    color="var(--lv-VERT)"
                    label={`${d.regions_covered} of ${d.regions_total} regions are covered by the models`}
                    ariaLabel={`${Math.round(coverage)} percent of the regions are covered by the models`}
                  >
                    <Link to="/admin/regions" className="hs-btn" data-variant="secondary" data-size="sm">Show regions</Link>
                  </GaugeTicks>
                </Panel>
              </Reveal>
            </div>
          </div>

          {/* Row 3: map with ranking (2/3) and field reports (1/3) */}
          <div className="grid items-stretch gap-4 xl:grid-cols-3">
            <Reveal delay={0.1} className="xl:col-span-2">
              <Panel fill title="Regions at a glance" actions={<Link to="/admin/regions" className="text-sm font-semibold" style={{ color: 'var(--hs-accent)' }}>Open the map</Link>}>
                <div className="grid gap-5 md:grid-cols-[14rem_1fr]">
                  <div>
                    <p className="mb-1 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--hs-text-3)' }}>Highest risk</p>
                    {d.top_regions.length === 0 ? (
                      <p className="text-sm" style={{ color: 'var(--hs-text-3)' }}>No ranking available.</p>
                    ) : (
                      <ul className="hs-divide">
                        {d.top_regions.map((r) => (
                          <li key={r.region_id}>
                            <Link to="/admin/regions/$id/insight/ai" params={{ id: r.region_id }} className="flex items-center justify-between gap-2 py-2.5">
                              <span className="flex min-w-0 flex-col gap-1">
                                <span className="truncate text-sm font-semibold" style={{ color: 'var(--hs-text)' }}>{r.name}</span>
                                <LevelBadge level={r.combined_level} />
                              </span>
                              <span className="hs-num text-sm font-bold" style={{ color: 'var(--hs-text)' }}>{pct(r.malaria_score)}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <RiskMap regions={map.data?.regions ?? []} scale={map.data?.scale} height={360} onSelect={(r) => navigate({ to: '/admin/regions/$id/insight/ai', params: { id: r.region_id } })} />
                </div>
              </Panel>
            </Reveal>

            <Reveal delay={0.14} className="h-full">
              <Panel fill title="Field reports" description="Last 7 days" actions={<Pill tone="neutral">{d.active_agents} active agents</Pill>}>
                {fr.total === 0 ? (
                  <EmptyState title="No report in the last 7 days" hint="Reports arrive by SMS or through the form in each region." />
                ) : (
                  <div className="flex h-full flex-col justify-between gap-5">
                    {[
                      { label: 'Accepted', n: fr.accepted, color: 'var(--lv-VERT)' },
                      { label: 'To review', n: fr.flagged, color: 'var(--lv-ORANGE)' },
                      { label: 'Rejected', n: fr.rejected, color: 'var(--lv-ROUGE)' },
                    ].map((b) => (
                      <div key={b.label}>
                        <div className="mb-2 flex items-center justify-between text-sm font-semibold">
                          <span style={{ color: 'var(--hs-text)' }}>{b.label}</span>
                          <span className="hs-num" style={{ color: 'var(--hs-text-2)' }}>{b.n} <span style={{ color: 'var(--hs-text-3)' }}>({share(b.n)}%)</span></span>
                        </div>
                        <div className="hs-bar" role="presentation"><i style={{ width: `${share(b.n)}%`, background: b.color }} /></div>
                      </div>
                    ))}
                    <p className="text-xs" style={{ color: 'var(--hs-text-3)' }}>{fr.total} reports received in the last 7 days.</p>
                  </div>
                )}
              </Panel>
            </Reveal>
          </div>

          {/* Row 4: alerts (2/3) and SMS dispatches (1/3) */}
          <div className="grid items-stretch gap-4 xl:grid-cols-3">
            <Reveal delay={0.1} className="xl:col-span-2">
              <Panel fill flush title="Open alerts" actions={<Link to="/admin/alerts" className="text-sm font-semibold" style={{ color: 'var(--hs-accent)' }}>View all</Link>}>
                {d.recent_alerts.length === 0 ? (
                  <EmptyState title="No open alert" hint="An alert is created when a region reaches the high or very high level." />
                ) : (
                  <ul className="hs-divide">
                    {d.recent_alerts.map((a) => (
                      <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <LevelBadge level={a.level} />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold" style={{ color: 'var(--hs-text)' }}>{a.headline}</p>
                            <p className="text-xs" style={{ color: 'var(--hs-text-3)' }}>Updated {timeAgo(a.updated_at)}</p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <Pill tone={a.status === 'dispatched' ? 'success' : 'warning'}>{a.status === 'dispatched' ? 'Sent' : 'To send'}</Pill>
                          <Link to="/admin/regions/$id/insight/ai" params={{ id: a.region_id }} className="text-sm font-semibold" style={{ color: 'var(--hs-accent)' }}>Open</Link>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </Reveal>

            <Reveal delay={0.14} className="h-full">
              <Panel fill flush title="Latest SMS dispatches">
                {d.recent_dispatches.length === 0 ? (
                  <EmptyState title="No SMS sent yet" hint="Open a region with an alert, or send a recipe from the Nutrition Recipes page." />
                ) : (
                  <ul className="hs-divide">
                    {d.recent_dispatches.map((x) => (
                      <li key={x.id} className="px-5 py-3.5">
                        <div className="flex items-center justify-between gap-3">
                          <span className="truncate text-sm font-semibold" style={{ color: 'var(--hs-text)' }}>{regionLabel(x.region_id)}</span>
                          <span className="text-xs" style={{ color: 'var(--hs-text-3)' }}>{timeAgo(x.created_at)}</span>
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-3">
                          {x.kind === 'recipe' ? <Pill tone="info">Recipe</Pill> : <LevelBadge level={x.level} />}
                          <span className="hs-num text-xs" style={{ color: 'var(--hs-text-3)' }}>{x.delivered}/{x.recipients} delivered</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </Reveal>
          </div>
        </>
      )}
    </div>
  )
}
