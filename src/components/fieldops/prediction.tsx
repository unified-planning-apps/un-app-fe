/**
 * src/components/fieldops/prediction.tsx
 * The prediction results of a region: one card per model (malaria, malnutrition) with the period it covers,
 * the level on the four-step scale, the figures and what drives them, then the history of the runs.
 */
import type { ReactNode } from 'react'
import { Activity, CalendarDays, Salad } from 'lucide-react'
import { LEVELS, LEVEL_LABEL, type Level, type PredictionPoint, type Snapshot } from '#/lib/api/fieldops'
import { EmptyState, LevelBadge, Notice, Panel, RiskScale, fmtDateTime, pct } from './ui'
import { TrendChart } from './charts'
import { featureLabel, groupLabel } from './labels'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const dayLabel = (d: Date) => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`
// const FOOTNOTE = 'The models are currently trained on synthetic data: treat the results as decision support.'

/** ISO year of a date (the year of its Thursday), needed to place an ISO week. */
function isoYear(d: Date): number {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7))
  return t.getUTCFullYear()
}

/** "Week 45, 3 Nov to 9 Nov 2026" for an ISO week. */
export function isoWeekLabel(year: number, week: number): string {
  const jan4 = new Date(Date.UTC(year, 0, 4))
  const monday = new Date(jan4)
  monday.setUTCDate(jan4.getUTCDate() - (jan4.getUTCDay() || 7) + 1 + (week - 1) * 7)
  const sunday = new Date(monday)
  sunday.setUTCDate(monday.getUTCDate() + 6)
  return `Week ${week}, ${dayLabel(monday)} to ${dayLabel(sunday)} ${sunday.getUTCFullYear()}`
}

/** Position of a GAM value on the four-step scale: 5, 10 and 15 percent are the boundaries between the levels. */
export function gamMarker(gam: number): number {
  const edges = [0, 5, 10, 15]
  let index = 0
  edges.forEach((edge, i) => { if (gam >= edge) index = i })
  const fraction = Math.min(1, Math.max(0, (gam - edges[index]) / 5))
  return (index + fraction) / 4
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/** Probabilities by level, whatever the key case or the container the model used. */
export function readProbabilities(raw: unknown): Array<{ level: Level; p: number }> | null {
  if (!raw || typeof raw !== 'object') return null
  const map = Object.fromEntries(Object.entries(raw as Record<string, unknown>).map(([k, v]) => [k.toUpperCase(), num(v)]))
  const rows = LEVELS.map((level) => ({ level, p: map[level] ?? 0 }))
  return rows.reduce((s, r) => s + r.p, 0) > 0 ? rows : null
}

/** A confidence interval as [low, high], from the several shapes a model may return. */
export function readInterval(raw: unknown): [number, number] | null {
  const pair = (v: unknown): [number, number] | null => {
    if (Array.isArray(v) && v.length === 2 && num(v[0]) !== null && num(v[1]) !== null) return [v[0] as number, v[1] as number]
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>
      for (const [lo, hi] of [['bas', 'haut'], ['low', 'high'], ['lower', 'upper'], ['min', 'max'], ['inf', 'sup']]) {
        if (num(o[lo]) !== null && num(o[hi]) !== null) return [o[lo] as number, o[hi] as number]
      }
    }
    return null
  }
  const direct = pair(raw)
  if (direct) return direct
  if (raw && typeof raw === 'object') {
    const entries = Object.entries(raw as Record<string, unknown>)
    const gam = entries.find(([k]) => /gam/i.test(k)) ?? entries[0]
    return gam ? pair(gam[1]) : null
  }
  return null
}

type Factor = { name: string; weight: number; share: number | null }

function readFactors(raw: unknown): Factor[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((f) => {
    if (!f || typeof f !== 'object') return []
    const o = f as Record<string, unknown>
    const name = [o.feature, o.variable, o.nom, o.name].find((v) => typeof v === 'string') as string | undefined
    const weight = [o.importance, o.contribution, o.valeur, o.value].map(num).find((v) => v !== null) ?? null
    const share = num(o.part_pct)
    return name && weight !== null ? [{ name, weight: Math.abs(weight), share }] : []
  })
}

/**
 * The drivers of a result. Each percentage is a share of influence, so the percentages of one list add up to at most 100:
 *  - when the model gives the share of each variable in the total influence (part_pct), it is shown as it is, and the
 *    remainder is "other variables";
 *  - otherwise the three values are shown as shares of the three drivers (they add up to 100 %), and the caption says so.
 */
function Drivers({ title, factors }: { title: string; factors: Factor[] }) {
  if (factors.length === 0) return null
  const top = factors.slice(0, 3)
  const exact = top.every((f) => f.share !== null)
  const sum = Math.max(1e-9, top.reduce((acc, f) => acc + f.weight, 0))
  const pct = top.map((f) => (exact ? (f.share as number) : (100 * f.weight) / sum))
  const rounded = pct.map((p) => Math.round(p))
  const others = exact ? Math.max(0, 100 - rounded.reduce((a, b) => a + b, 0)) : 0
  return (
    <div>
      <p className="mb-2.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--hs-text-3)' }}>{title}</p>
      <ul className="space-y-2.5">
        {top.map((f, i) => (
          <li key={f.name}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-medium" style={{ color: 'var(--hs-text-2)' }}>{featureLabel(f.name)}</span>
              <span className="hs-num font-semibold" style={{ color: 'var(--hs-text)' }}>{rounded[i]}%</span>
            </div>
            <div className="hs-bar" role="presentation"><i style={{ width: `${pct[i]}%`, background: 'var(--hs-accent)' }} /></div>
          </li>
        ))}
        {exact && others > 0 && (
          <li className="flex items-center justify-between text-xs" style={{ color: 'var(--hs-text-3)' }}>
            <span>Other variables</span><span className="hs-num font-semibold">{others}%</span>
          </li>
        )}
      </ul>
      <p className="mt-2 text-[11px]" style={{ color: 'var(--hs-text-3)' }}>
        {exact ? 'Share of the total influence on this result.' : ' '}
      </p>
    </div>
  )
}

function Shell({ icon, title, subtitle, period, children }: { icon: ReactNode; title: string; subtitle: string; period: string; children: ReactNode }) {
  return (
    <section className="hs-card flex h-full flex-col p-6" aria-label={title}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="hs-icon-tile !h-11 !w-11" aria-hidden="true">{icon}</span>
          <div>
            <h2 className="text-base font-bold" style={{ color: 'var(--hs-text)' }}>{title}</h2>
            <p className="text-xs" style={{ color: 'var(--hs-text-3)' }}>{subtitle}</p>
          </div>
        </div>
        <span className="hs-badge" data-tone="info"><CalendarDays size={13} aria-hidden="true" />{period}</span>
      </header>
      <div className="mt-6 flex-1 space-y-6">{children}</div>
    </section>
  )
}

function Headline({ label, value, level, side }: { label: string; value: string; level?: Level | null; side: { label: string; value: string } | null }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--hs-text-3)' }}>{label}</p>
        <p className="hs-num mt-1 text-[2.5rem] font-extrabold leading-none tracking-tight" style={{ color: level ? `var(--lv-${level}-fg)` : 'var(--hs-text)' }}>{value}</p>
      </div>
      <div className="flex items-end gap-5">
        {side && <dl className="hs-stat text-right"><dt>{side.label}</dt><dd>{side.value}</dd></dl>}
        <LevelBadge level={level} />
      </div>
    </div>
  )
}

function Notes({ children }: { children: ReactNode }) {
  return <p className="border-t pt-3 text-[11px]" style={{ borderColor: 'var(--hs-line)', color: 'var(--hs-text-3)' }}>{children}</p>
}

export function MalariaCard({ snap }: { snap: Snapshot | null }) {
  const payload = snap?.payload ?? {}
  const year = snap ? isoYear(new Date(snap.created_at)) : new Date().getUTCFullYear()
  const period = typeof payload.week === 'number' ? isoWeekLabel(year, payload.week) : 'Current week'
  const probabilities = readProbabilities(payload.probabilities)
  const climate = payload.climate as Record<string, number | null> | null | undefined
  const climateStats = climate ? [
    ['Temperature', climate.temp_mean_c, ' C'], ['Rain, 28 days', climate.rain_28d_mm, ' mm'], ['Humidity', climate.humidity_pct, '%'], ['Climate suitability', climate.suitability, '/100'],
  ].filter(([, v]) => typeof v === 'number') as Array<[string, number, string]> : []
  return (
    <Shell icon={<Activity size={20} />} title="Malaria" subtitle="Weekly model: risk level for the week" period={period}>
      {!snap && <EmptyState title="No malaria prediction yet" hint="An administrator runs the predictions from the Dashboard." />}
      {snap && payload.covered === false && <Notice tone="warning">This region is not covered by the malaria model.</Notice>}
      {snap && payload.insufficient_data === true && <Notice tone="warning">Not enough weekly observations to predict this region. Field reports and imported data feed the model.</Notice>}
      {snap && payload.error && <Notice tone="danger">The prediction failed for this region.</Notice>}
      {snap?.level && (
        <>
          <Headline label="Predicted risk level" value={LEVEL_LABEL[snap.level]} level={snap.level} side={snap.score !== null ? { label: 'Risk score', value: pct(snap.score) } : null} />
          <RiskScale level={snap.level} />
          {probabilities && (
            <div>
              <p className="mb-2.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--hs-text-3)' }}>Probability by level</p>
              <div className="flex h-2.5 overflow-hidden rounded-full" role="img" aria-label={probabilities.map((r) => `${LEVEL_LABEL[r.level]} ${Math.round(r.p * 100)} percent`).join(', ')}>
                {probabilities.map((r) => <span key={r.level} style={{ width: `${r.p * 100}%`, background: `var(--lv-${r.level})` }} />)}
              </div>
              <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-xs" style={{ color: 'var(--hs-text-2)' }}>
                {probabilities.map((r) => <li key={r.level} className="flex items-center gap-1.5"><span className="hs-dot" style={{ background: `var(--lv-${r.level})` }} aria-hidden="true" />{LEVEL_LABEL[r.level]} <strong className="hs-num" style={{ color: 'var(--hs-text)' }}>{Math.round(r.p * 100)}%</strong></li>)}
              </ul>
            </div>
          )}
          <Drivers title="What drives this result (SHAP)" factors={readFactors(payload.top_factors)} />
          {climateStats.length > 0 && (
            <div>
              <p className="mb-2.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--hs-text-3)' }}>Climate used by the model</p>
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {climateStats.map(([label, value, unit]) => <div key={label} className="hs-stat"><dt>{label}</dt><dd className="!text-base">{Math.round(value * 10) / 10}{unit}</dd></div>)}
              </dl>
            </div>
          )}
          <Notes>{payload.model_version ? `Model ${payload.model_version}. ` : ''}Computed {fmtDateTime(snap.created_at)}</Notes>
        </>
      )}
    </Shell>
  )
}

export function NutritionCard({ snap }: { snap: Snapshot | null }) {
  const payload = snap?.payload ?? {}
  const horizon = typeof payload.horizon_days === 'number' ? payload.horizon_days : 14
  const until = snap ? new Date(new Date(snap.created_at).getTime() + horizon * 86_400_000) : null
  const period = until ? `Next ${horizon} days, until ${dayLabel(until)} ${until.getUTCFullYear()}` : `Next ${horizon} days`
  const gam = snap?.value ?? null
  const sam = num(payload.sam_pct)
  const interval = readInterval(payload.confidence_intervals)
  const populations: string[] = Array.isArray(payload.vulnerable_populations)
    ? payload.vulnerable_populations.flatMap((p: unknown) => (typeof p === 'string' ? [p] : p && typeof p === 'object' ? [String((p as Record<string, unknown>).groupe ?? (p as Record<string, unknown>).nom ?? (p as Record<string, unknown>).label ?? '')].filter(Boolean) : []))
    : []
  return (
    <Shell icon={<Salad size={20} />} title="Acute malnutrition" subtitle={`Forecast of the GAM rate, ${horizon} days ahead`} period={period}>
      {!snap && <EmptyState title="No malnutrition prediction yet" hint="An administrator runs the predictions from the Dashboard." />}
      {snap && payload.covered === false && <Notice tone="warning">This region is not covered by the malnutrition model.</Notice>}
      {snap && payload.error && <Notice tone="danger">The prediction failed for this region.</Notice>}
      {snap && snap.level && gam !== null && (
        <>
          <Headline label="Predicted GAM rate" value={`${gam.toFixed(1)}%`} level={snap.level} side={sam !== null ? { label: 'Severe (SAM)', value: `${sam.toFixed(1)}%` } : null} />
          <div>
            <RiskScale level={snap.level} marker={gamMarker(gam)} ticks={['5%', '10%', '15%']} />
            {interval && <p className="hs-num mt-3 text-xs" style={{ color: 'var(--hs-text-3)' }}>Confidence interval: <strong style={{ color: 'var(--hs-text)' }}>{interval[0].toFixed(1)}% to {interval[1].toFixed(1)}%</strong></p>}
          </div>
          {populations.length > 0 && (
            <div>
              <p className="mb-2.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--hs-text-3)' }}>Most exposed groups</p>
              <ul className="flex flex-wrap gap-2">{populations.slice(0, 6).map((p) => <li key={p} className="rounded-full border px-3 py-1 text-xs font-medium" style={{ borderColor: 'var(--hs-line)', background: 'var(--hs-surface-2)', color: 'var(--hs-text)' }}>{groupLabel(p)}</li>)}</ul>
            </div>
          )}
          <Drivers title="What drives this result" factors={readFactors(payload.top_factors)} />
          <Notes>{payload.model_version ? `Model ${payload.model_version}. ` : ''}Computed {fmtDateTime(snap.created_at)}. Thresholds: 5, 10 and 15 percent.</Notes>
        </>
      )}
    </Shell>
  )
}

const stamp = (iso: string) => dayLabel(new Date(iso))

export function PredictionHistory({ malaria, nutrition }: { malaria: PredictionPoint[]; nutrition: PredictionPoint[] }) {
  const malariaPoints = malaria.filter((p) => p.score !== null)
  const nutritionPoints = nutrition.filter((p) => p.value !== null)
  const enough = malariaPoints.length >= 2 || nutritionPoints.length >= 2
  return (
    <Panel title="Prediction history" description="How the results of this region changed from one run to the next">
      {!enough ? (
        <EmptyState icon={<Activity size={20} />} title="The history builds up with each run" hint="Two runs are needed to draw a curve. Running the predictions every week gives a readable history." />
      ) : (
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-sm font-semibold" style={{ color: 'var(--hs-text)' }}>Malaria risk score</p>
            {malariaPoints.length >= 2 ? (
              <TrendChart area legend={false} height={190} ariaLabel="Malaria risk score by prediction run" labels={malariaPoints.map((p) => stamp(p.at))} format={(v) => `${Math.round(v)}%`}
                series={[{ name: 'Risk score', color: 'var(--hs-accent)', values: malariaPoints.map((p) => Math.round((p.score as number) * 100)) }]} />
            ) : <p className="text-xs" style={{ color: 'var(--hs-text-3)' }}>Not enough runs yet.</p>}
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold" style={{ color: 'var(--hs-text)' }}>Predicted GAM rate</p>
            {nutritionPoints.length >= 2 ? (
              <TrendChart area legend={false} height={190} ariaLabel="Predicted malnutrition rate by prediction run" labels={nutritionPoints.map((p) => stamp(p.at))} format={(v) => `${Math.round(v * 10) / 10}%`}
                series={[{ name: 'GAM', color: 'var(--lv-ORANGE)', values: nutritionPoints.map((p) => p.value as number) }]} />
            ) : <p className="text-xs" style={{ color: 'var(--hs-text-3)' }}>Not enough runs yet.</p>}
          </div>
        </div>
      )}
    </Panel>
  )
}
