/**
 * src/components/fieldops/report/ReportDetail.tsx
 * Read-only presentation of one field report with its structured sections.
 */
import type { ReactNode } from 'react'
import type { ReportDetail } from '#/lib/api/fieldops'
import { Notice, Pill, filterTone, fmtDate, fmtDateTime } from '../ui'
import { AGE_GROUPS, OUTCOME_LABEL, RESULT_LABEL, SEVERITY_LABEL, SEX_LABEL, SPECIES_LABEL, STOCKOUT_LABEL, TEST_TYPE_LABEL, TREATMENT_LABEL, formatAge } from './options'

const dash = (v: number | null | undefined) => (v === null || v === undefined ? '-' : String(v))

function Figure({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg border px-3 py-2.5" style={{ borderColor: 'var(--hs-line)' }}>
      <p className="text-[11px]" style={{ color: 'var(--hs-text-3)' }}>{label}</p>
      <p className="mt-0.5 text-lg font-bold" style={{ color: 'var(--hs-text)' }}>{value}</p>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--hs-text-3)' }}>{title}</h3>
      {children}
    </section>
  )
}

export function ReportDetailView({ report: r }: { report: ReportDetail }) {
  const positivity = r.tests_done ? Math.round(((r.cases_confirmed ?? 0) / r.tests_done) * 100) : null
  const place = [r.facility, r.village, r.commune, r.district].filter(Boolean).join(', ')
  const nutrition = [r.screened_muac, r.sam_cases, r.mam_cases, r.oedema_cases, r.nutrition_referrals].some((v) => v !== null)
  const testRows = [
    { label: 'Rapid test (RDT)', tests: r.tests_rdt, positive: r.positive_rdt },
    { label: 'Microscopy', tests: r.tests_microscopy, positive: r.positive_microscopy },
  ].filter((t) => t.tests !== null || t.positive !== null)

  return (
    <div className="space-y-6 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Pill tone={r.report_type === 'event' ? 'warning' : 'neutral'}>{r.report_type === 'event' ? 'Event notification' : 'Weekly report'}</Pill>
        <Pill tone={filterTone(r.filter_status)}>{r.filter_status}</Pill>
        <Pill>{`Review: ${r.review_status}`}</Pill>
        <Pill tone={r.source === 'SMS' ? 'info' : 'neutral'}>{r.source === 'SMS' ? 'SMS' : 'Web form'}</Pill>
      </div>
      <p style={{ color: 'var(--hs-text-2)' }}>
        Week {r.iso_week} of {r.iso_year} ({fmtDate(r.report_date)}){place ? ` - ${place}` : ''}. Reported by {r.agent_name ?? r.sender_phone ?? 'an unknown sender'}{r.submitted_by ? ` (entered by ${r.submitted_by})` : ''} on {fmtDateTime(r.created_at)}.
      </p>
      {r.filter_reason && <Notice tone={r.filter_status === 'rejected' ? 'danger' : 'warning'}>{r.filter_reason}</Notice>}
      {r.event_summary && <Section title="What happened"><p className="whitespace-pre-wrap">{r.event_summary}</p></Section>}

      {r.report_type === 'weekly' && (
        <Section title="Malaria">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Figure label="Tests performed" value={dash(r.tests_done)} />
            <Figure label="Confirmed cases" value={dash(r.cases_confirmed)} />
            <Figure label="Positivity" value={positivity === null ? '-' : `${positivity}%`} />
            <Figure label="Deaths" value={dash(r.deaths)} />
            <Figure label="Clinical cases" value={dash(r.clinical_cases)} />
            <Figure label="Severe cases" value={dash(r.severe_cases)} />
            <Figure label="Referred" value={dash(r.referrals)} />
            <Figure label="Pregnant women" value={dash(r.pregnant_cases)} />
          </div>
          {r.act_treated !== null && <p className="mt-2 text-xs" style={{ color: 'var(--hs-text-3)' }}>ACT courses given: {r.act_treated}</p>}
        </Section>
      )}
      {r.report_type === 'event' && <Section title="Figures"><div className="grid grid-cols-2 gap-3 md:grid-cols-4"><Figure label="Deaths" value={dash(r.deaths)} /><Figure label="Cases involved" value={dash(r.cases_confirmed)} /></div></Section>}

      {testRows.length > 0 && (
        <Section title="By test type">
          <table className="w-full max-w-xl text-left">
            <thead><tr className="text-xs" style={{ color: 'var(--hs-text-3)' }}><th className="pb-1 font-medium">Test</th><th className="pb-1 font-medium">Performed</th><th className="pb-1 font-medium">Positive</th><th className="pb-1 font-medium">Positivity</th></tr></thead>
            <tbody>{testRows.map((t) => <tr key={t.label}><td className="py-1">{t.label}</td><td>{dash(t.tests)}</td><td>{dash(t.positive)}</td><td>{t.tests ? `${Math.round(((t.positive ?? 0) / t.tests) * 100)}%` : '-'}</td></tr>)}</tbody>
          </table>
        </Section>
      )}

      {r.cases_by_age_sex && (
        <Section title="Confirmed cases by age and sex">
          <table className="w-full max-w-xl text-left">
            <thead><tr className="text-xs" style={{ color: 'var(--hs-text-3)' }}><th className="pb-1 font-medium">Age group</th><th className="pb-1 font-medium">Male</th><th className="pb-1 font-medium">Female</th></tr></thead>
            <tbody>{AGE_GROUPS.map((g) => <tr key={g.key}><td className="py-1">{g.label}</td><td>{r.cases_by_age_sex?.[g.key].m ?? 0}</td><td>{r.cases_by_age_sex?.[g.key].f ?? 0}</td></tr>)}</tbody>
          </table>
        </Section>
      )}

      {nutrition && (
        <Section title="Malnutrition screening">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Figure label="Screened" value={dash(r.screened_muac)} />
            <Figure label="Severe (SAM)" value={dash(r.sam_cases)} />
            <Figure label="Moderate (MAM)" value={dash(r.mam_cases)} />
            <Figure label="With oedema" value={dash(r.oedema_cases)} />
            <Figure label="Referred" value={dash(r.nutrition_referrals)} />
          </div>
        </Section>
      )}

      {r.stockouts.length > 0 && <Section title="Stock-outs"><div className="flex flex-wrap gap-2">{r.stockouts.map((s) => <Pill key={s} tone="warning">{STOCKOUT_LABEL[s] ?? s}</Pill>)}</div></Section>}

      {r.cases.length > 0 && (
        <Section title={`Individual cases (${r.cases.length})`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead><tr className="text-xs" style={{ color: 'var(--hs-text-3)' }}>{['Age', 'Sex', 'Village', 'Test', 'Result', 'Parasite', 'Severity', 'Treatment', 'Outcome'].map((h) => <th key={h} className="pb-1 pr-3 font-medium">{h}</th>)}</tr></thead>
              <tbody>
                {r.cases.map((c) => (
                  <tr key={c.id} className="border-t" style={{ borderColor: 'var(--hs-line)' }}>
                    <td className="py-1.5 pr-3">{formatAge(c.age_months)}</td>
                    <td className="pr-3">{SEX_LABEL[c.sex]}{c.pregnant ? ' (pregnant)' : ''}</td>
                    <td className="pr-3">{c.village ?? '-'}</td>
                    <td className="pr-3">{TEST_TYPE_LABEL[c.test_type]}</td>
                    <td className="pr-3">{RESULT_LABEL[c.test_result]}</td>
                    <td className="pr-3">{c.species ? SPECIES_LABEL[c.species] : '-'}</td>
                    <td className="pr-3">{SEVERITY_LABEL[c.severity]}</td>
                    <td className="pr-3">{c.treatment ? TREATMENT_LABEL[c.treatment] : '-'}</td>
                    <td className="pr-3">{OUTCOME_LABEL[c.outcome]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}
      {!r.cases_visible && r.cases_listed > 0 && <Notice tone="info">{r.cases_listed} individual cases are attached to this report. Case-level details are restricted to coordinators.</Notice>}

      {(r.notes || r.raw_text) && (
        <Section title="Notes">
          {r.notes && <p className="whitespace-pre-wrap">{r.notes}</p>}
          {r.raw_text && <p className="mt-2 text-xs" style={{ color: 'var(--hs-text-3)' }}>Original SMS: {r.raw_text}</p>}
        </Section>
      )}
    </div>
  )
}
