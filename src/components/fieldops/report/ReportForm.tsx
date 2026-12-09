/**
 * src/components/fieldops/report/ReportForm.tsx
 * Structured field report: place and period, malaria testing by test type, age and sex,
 * severe cases and referrals, malnutrition screening, stock-outs, optional individual cases
 * and notes. Used by coordinators (any agent of a region) and by field agents (themselves).
 * Checks mirror the server rules; the server remains the authority.
 */
import { useMemo, useState } from 'react'
import { Plus, ShieldCheck, Trash2 } from 'lucide-react'
import type { CaseInput, ReportInput, ReportSubmitResult, StockoutCode } from '#/lib/api/fieldops'
import { Button, Field, Notice, Panel, Pill, Segmented, errorMessage, filterTone, inputClass } from '../ui'
import { AGE_GROUPS, OUTCOME_LABEL, RESULT_LABEL, SEVERITY_LABEL, SEX_LABEL, SPECIES_LABEL, STOCKOUT_OPTIONS, TEST_TYPE_LABEL, TREATMENT_LABEL, isoWeek } from './options'

type GroupKey = (typeof AGE_GROUPS)[number]['key']
interface FormState {
  type: 'weekly' | 'event'
  date: string
  agentId: string
  district: string
  commune: string
  village: string
  facility: string
  entry: 'detailed' | 'quick'
  testsRdt: string
  positiveRdt: string
  testsMic: string
  positiveMic: string
  testsTotal: string
  casesTotal: string
  clinical: string
  severe: string
  deaths: string
  referrals: string
  pregnant: string
  act: string
  age: Record<GroupKey, { m: string; f: string }>
  screened: string
  sam: string
  mam: string
  oedema: string
  nutRef: string
  stockouts: StockoutCode[]
  eventSummary: string
  notes: string
}
interface CaseDraft {
  key: number
  ageValue: string
  ageUnit: 'years' | 'months'
  sex: CaseInput['sex']
  pregnant: boolean
  village: string
  test_type: CaseInput['test_type']
  test_result: CaseInput['test_result']
  species: string
  severity: CaseInput['severity']
  treatment: string
  outcome: CaseInput['outcome']
  onset_date: string
}

const today = () => new Date().toISOString().slice(0, 10)
const emptyAge = (): FormState['age'] => ({ u5: { m: '', f: '' }, age5_14: { m: '', f: '' }, age15p: { m: '', f: '' } })
const initial = (defaults?: { district?: string | null; commune?: string | null; facility?: string | null }): FormState => ({
  type: 'weekly', date: today(), agentId: '', district: defaults?.district ?? '', commune: defaults?.commune ?? '', village: '', facility: defaults?.facility ?? '',
  entry: 'detailed', testsRdt: '', positiveRdt: '', testsMic: '', positiveMic: '', testsTotal: '', casesTotal: '',
  clinical: '', severe: '', deaths: '0', referrals: '', pregnant: '', act: '', age: emptyAge(),
  screened: '', sam: '', mam: '', oedema: '', nutRef: '', stockouts: [], eventSummary: '', notes: '',
})

const num = (v: string): number | null => {
  if (v.trim() === '') return null
  const x = Number(v)
  return Number.isFinite(x) && x >= 0 ? Math.floor(x) : null
}
const sum = (...v: Array<number | null>): number | null => (v.every((x) => x === null) ? null : v.reduce<number>((a, b) => a + (b ?? 0), 0))

function Num({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  return (
    <Field label={label} hint={hint}>
      <input type="number" inputMode="numeric" min={0} className={inputClass} value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  )
}

interface Props {
  regionId: string
  /** Coordinators choose the reporting agent; a field agent reports as themselves. */
  agents?: Array<{ id: number; full_name: string }>
  fixedAgentName?: string
  defaults?: { district?: string | null; commune?: string | null; facility?: string | null }
  onSubmit: (body: ReportInput) => Promise<ReportSubmitResult>
  onSubmitted?: (result: ReportSubmitResult) => void
}

export function ReportForm({ regionId, agents, fixedAgentName, defaults, onSubmit, onSubmitted }: Props) {
  const [f, setF] = useState<FormState>(() => initial(defaults))
  const [cases, setCases] = useState<CaseDraft[]>([])
  const [counter, setCounter] = useState(1)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<ReportSubmitResult | null>(null)
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setF((prev) => ({ ...prev, [key]: value }))

  const detailed = f.entry === 'detailed'
  const calc = useMemo(() => {
    const tests = detailed ? sum(num(f.testsRdt), num(f.testsMic)) : num(f.testsTotal)
    const confirmed = detailed ? sum(num(f.positiveRdt), num(f.positiveMic)) : num(f.casesTotal)
    const ageValues = AGE_GROUPS.flatMap((g) => [num(f.age[g.key].m), num(f.age[g.key].f)])
    const ageEntered = ageValues.some((v) => v !== null)
    const ageTotal = ageValues.reduce<number>((a, b) => a + (b ?? 0), 0)
    const positivity = tests && confirmed !== null && tests > 0 ? confirmed / tests : null

    const issues: string[] = []
    const hints: string[] = []
    const weekly = f.type === 'weekly'
    if (weekly && tests === null) issues.push('Enter the number of tests performed.')
    if (weekly && confirmed === null) issues.push('Enter the number of confirmed cases.')
    if (tests !== null && confirmed !== null && confirmed > tests) issues.push('Confirmed cases cannot exceed tests performed.')
    if (detailed) {
      if ((num(f.positiveRdt) ?? 0) > (num(f.testsRdt) ?? 0)) issues.push('RDT positives exceed RDT tests.')
      if ((num(f.positiveMic) ?? 0) > (num(f.testsMic) ?? 0)) issues.push('Microscopy positives exceed microscopy tests.')
    }
    if (weekly && confirmed !== null) {
      if ((num(f.deaths) ?? 0) > confirmed + (num(f.clinical) ?? 0)) issues.push('Deaths exceed confirmed and clinical cases.')
      if ((num(f.severe) ?? 0) > confirmed) issues.push('Severe cases exceed confirmed cases.')
      if ((num(f.pregnant) ?? 0) > confirmed) issues.push('Pregnant cases exceed confirmed cases.')
    }
    if (num(f.screened) !== null && (num(f.sam) ?? 0) + (num(f.mam) ?? 0) > (num(f.screened) ?? 0)) issues.push('Malnutrition cases exceed children screened.')
    if (f.type === 'event' && f.eventSummary.trim().length < 10) issues.push('Describe the event (at least 10 characters).')
    if (f.notes.length > 4000) issues.push('Notes are limited to 4000 characters.')
    if (weekly && ageEntered && confirmed !== null && ageTotal !== confirmed) hints.push(`The age and sex table adds up to ${ageTotal}, confirmed cases are ${confirmed}. The report will be flagged for review.`)
    if (positivity !== null && tests !== null && tests >= 20 && positivity > 0.6) hints.push('Test positivity is above 60 percent: the report will be flagged for review.')
    const listedPositive = cases.filter((c) => c.test_result === 'positive').length
    if (confirmed !== null && listedPositive > confirmed) hints.push('More positive cases are listed than confirmed cases.')
    return { tests, confirmed, positivity, issues, hints, ageEntered, ageTotal }
  }, [f, cases, detailed])

  const week = isoWeek(new Date(f.date || today()))

  const payload = (): ReportInput => {
    const body: ReportInput = {
      region_id: regionId,
      report_type: f.type,
      report_date: f.date || null,
      agent_id: f.agentId ? Number(f.agentId) : null,
      district: f.district.trim() || null,
      commune: f.commune.trim() || null,
      village: f.village.trim() || null,
      facility: f.facility.trim() || null,
      deaths: num(f.deaths) ?? 0,
      clinical_cases: num(f.clinical),
      severe_cases: num(f.severe),
      referrals: num(f.referrals),
      pregnant_cases: num(f.pregnant),
      act_treated: num(f.act),
      screened_muac: num(f.screened),
      sam_cases: num(f.sam),
      mam_cases: num(f.mam),
      oedema_cases: num(f.oedema),
      nutrition_referrals: num(f.nutRef),
      stockouts: f.stockouts,
      event_summary: f.type === 'event' ? f.eventSummary.trim() : null,
      notes: f.notes.trim() || null,
    }
    if (detailed) {
      body.tests_rdt = num(f.testsRdt); body.positive_rdt = num(f.positiveRdt)
      body.tests_microscopy = num(f.testsMic); body.positive_microscopy = num(f.positiveMic)
    } else {
      body.tests_done = num(f.testsTotal); body.cases_confirmed = num(f.casesTotal)
    }
    if (calc.ageEntered) {
      body.cases_by_age_sex = {
        u5: { m: num(f.age.u5.m) ?? 0, f: num(f.age.u5.f) ?? 0 },
        age5_14: { m: num(f.age.age5_14.m) ?? 0, f: num(f.age.age5_14.f) ?? 0 },
        age15p: { m: num(f.age.age15p.m) ?? 0, f: num(f.age.age15p.f) ?? 0 },
      }
    }
    body.cases = cases.map((c) => {
      const age = num(c.ageValue)
      return {
        age_months: age === null ? null : c.ageUnit === 'years' ? Math.round(age * 12) : age,
        sex: c.sex, pregnant: c.sex === 'F' ? c.pregnant : null, village: c.village.trim() || null,
        test_type: c.test_type, test_result: c.test_result,
        species: (c.species || null) as CaseInput['species'], severity: c.severity,
        treatment: (c.treatment || null) as CaseInput['treatment'], outcome: c.outcome, onset_date: c.onset_date || null,
      }
    })
    return body
  }

  const submit = async () => {
    setPending(true); setError(null); setResult(null)
    try {
      const r = await onSubmit(payload())
      setResult(r)
      if (r.filter_status !== 'rejected') { setF((prev) => ({ ...initial(defaults), agentId: prev.agentId, village: prev.village })); setCases([]) }
      onSubmitted?.(r)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setPending(false)
    }
  }

  const addCase = () => {
    setCases((rows) => [...rows, { key: counter, ageValue: '', ageUnit: 'years', sex: 'U', pregnant: false, village: f.village, test_type: 'rdt', test_result: 'positive', species: '', severity: 'uncomplicated', treatment: '', outcome: 'unknown', onset_date: '' }])
    setCounter((c) => c + 1)
  }
  const patchCase = (key: number, patch: Partial<CaseDraft>) => setCases((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const toggleStockout = (code: StockoutCode) => set('stockouts', f.stockouts.includes(code) ? f.stockouts.filter((c) => c !== code) : [...f.stockouts, code])

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-6">
        <Panel title="1. Report type, place and period">
          <div className="space-y-4">
            <Segmented label="Report type" value={f.type} onChange={(v) => set('type', v)} options={[{ value: 'weekly', label: 'Weekly report' }, { value: 'event', label: 'Event notification' }]} />
            {f.type === 'event' && <Notice tone="warning">Use an event notification for an unusual situation (cluster of cases, deaths, stock-out). It goes straight to a coordinator for review.</Notice>}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Field label="Date" hint={`ISO week ${week}`}><input type="date" max={today()} className={inputClass} value={f.date} onChange={(e) => set('date', e.target.value)} /></Field>
              {agents && (
                <Field label="Reporting agent"><select className={inputClass} value={f.agentId} onChange={(e) => set('agentId', e.target.value)}><option value="">Not specified</option>{agents.map((a) => <option key={a.id} value={a.id}>{a.full_name}</option>)}</select></Field>
              )}
              {fixedAgentName && <Field label="Reporting as"><input className={inputClass} value={fixedAgentName} disabled /></Field>}
              <Field label="Health facility or site"><input className={inputClass} value={f.facility} maxLength={120} onChange={(e) => set('facility', e.target.value)} placeholder="Health centre, community site" /></Field>
              <Field label="District"><input className={inputClass} value={f.district} maxLength={80} onChange={(e) => set('district', e.target.value)} /></Field>
              <Field label="Commune"><input className={inputClass} value={f.commune} maxLength={80} onChange={(e) => set('commune', e.target.value)} /></Field>
              <Field label="Village or fokontany"><input className={inputClass} value={f.village} maxLength={120} onChange={(e) => set('village', e.target.value)} /></Field>
            </div>
          </div>
        </Panel>

        {f.type === 'event' && (
          <Panel title="2. What happened">
            <Field label="Description" hint={`${f.eventSummary.length} of 2000 characters`}>
              <textarea className={inputClass} rows={5} maxLength={2000} value={f.eventSummary} onChange={(e) => set('eventSummary', e.target.value)} placeholder="What, where, since when, how many people are affected, what has been done so far." />
            </Field>
            <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
              <Num label="Deaths" value={f.deaths} onChange={(v) => set('deaths', v)} />
              <Num label="Cases involved (if known)" value={f.casesTotal} onChange={(v) => set('casesTotal', v)} />
            </div>
          </Panel>
        )}

        {f.type === 'weekly' && (
          <>
            <Panel title="2. Malaria testing and cases" actions={<Segmented label="Entry mode" value={f.entry} onChange={(v) => set('entry', v)} options={[{ value: 'detailed', label: 'By test type' }, { value: 'quick', label: 'Totals only' }]} />}>
              {detailed ? (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <Num label="Rapid tests performed" value={f.testsRdt} onChange={(v) => set('testsRdt', v)} />
                  <Num label="Rapid tests positive" value={f.positiveRdt} onChange={(v) => set('positiveRdt', v)} />
                  <Num label="Microscopy performed" value={f.testsMic} onChange={(v) => set('testsMic', v)} />
                  <Num label="Microscopy positive" value={f.positiveMic} onChange={(v) => set('positiveMic', v)} />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <Num label="Tests performed" value={f.testsTotal} onChange={(v) => set('testsTotal', v)} />
                  <Num label="Confirmed cases" value={f.casesTotal} onChange={(v) => set('casesTotal', v)} />
                </div>
              )}
              <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
                <Num label="Clinical cases (not tested)" value={f.clinical} onChange={(v) => set('clinical', v)} />
                <Num label="Severe cases" value={f.severe} onChange={(v) => set('severe', v)} />
                <Num label="Pregnant women among cases" value={f.pregnant} onChange={(v) => set('pregnant', v)} />
                <Num label="Deaths" value={f.deaths} onChange={(v) => set('deaths', v)} />
                <Num label="Referred to a hospital" value={f.referrals} onChange={(v) => set('referrals', v)} />
                <Num label="ACT courses given" value={f.act} onChange={(v) => set('act', v)} />
              </div>
            </Panel>

            <Panel title="3. Confirmed cases by age and sex" description="Optional. When filled in, the total must match the confirmed cases.">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs" style={{ color: 'var(--hs-text-3)' }}><th className="pb-2 font-medium">Age group</th><th className="pb-2 font-medium">Male</th><th className="pb-2 font-medium">Female</th></tr></thead>
                <tbody>
                  {AGE_GROUPS.map((g) => (
                    <tr key={g.key}>
                      <td className="py-1.5 pr-3">{g.label}</td>
                      {(['m', 'f'] as const).map((sex) => (
                        <td key={sex} className="py-1.5 pr-3">
                          <input type="number" min={0} inputMode="numeric" aria-label={`${g.label}, ${sex === 'm' ? 'male' : 'female'}`} className={inputClass} value={f.age[g.key][sex]} onChange={(e) => setF((prev) => ({ ...prev, age: { ...prev.age, [g.key]: { ...prev.age[g.key], [sex]: e.target.value } } }))} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>

            <Panel title="4. Malnutrition screening (MUAC)" description="Optional. Children screened with the mid-upper arm circumference tape.">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                <Num label="Children screened" value={f.screened} onChange={(v) => set('screened', v)} />
                <Num label="Severe acute (SAM)" value={f.sam} onChange={(v) => set('sam', v)} hint="MUAC under 115 mm" />
                <Num label="Moderate acute (MAM)" value={f.mam} onChange={(v) => set('mam', v)} hint="115 to 124 mm" />
                <Num label="With oedema" value={f.oedema} onChange={(v) => set('oedema', v)} />
                <Num label="Referred for care" value={f.nutRef} onChange={(v) => set('nutRef', v)} />
              </div>
            </Panel>
          </>
        )}

        <Panel title={f.type === 'weekly' ? '5. Stock-outs' : '3. Stock-outs'} description="Select the items that ran out during the period.">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Stock-outs">
            {STOCKOUT_OPTIONS.map((o) => (
              <button key={o.value} type="button" aria-pressed={f.stockouts.includes(o.value)} onClick={() => toggleStockout(o.value)} className="hs-toggle">{o.label}</button>
            ))}
          </div>
        </Panel>

        {f.type === 'weekly' && (
          <Panel title="6. Individual cases" description="Optional. Add the cases you want to document. Do not enter names, phone numbers or any direct identifier." actions={<Button variant="secondary" size="sm" onClick={addCase} disabled={cases.length >= 200}><Plus size={14} /> Add a case</Button>}>
            {cases.length === 0 && <p className="text-sm" style={{ color: 'var(--hs-text-3)' }}>No individual case added.</p>}
            <div className="space-y-3">
              {cases.map((c, i) => (
                <div key={c.key} className="rounded-lg border p-3" style={{ borderColor: 'var(--hs-line)' }}>
                  <div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold">Case {i + 1}</span><button type="button" className="hs-iconbtn" aria-label={`Remove case ${i + 1}`} onClick={() => setCases((rows) => rows.filter((r) => r.key !== c.key))}><Trash2 size={14} /></button></div>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    <Field label="Age"><div className="flex gap-1.5"><input type="number" min={0} className={inputClass} value={c.ageValue} onChange={(e) => patchCase(c.key, { ageValue: e.target.value })} /><select className={`${inputClass} !w-24`} aria-label="Age unit" value={c.ageUnit} onChange={(e) => patchCase(c.key, { ageUnit: e.target.value as CaseDraft['ageUnit'] })}><option value="years">years</option><option value="months">months</option></select></div></Field>
                    <Field label="Sex"><select className={inputClass} value={c.sex} onChange={(e) => patchCase(c.key, { sex: e.target.value as CaseDraft['sex'] })}>{(Object.keys(SEX_LABEL) as Array<keyof typeof SEX_LABEL>).map((k) => <option key={k} value={k}>{SEX_LABEL[k]}</option>)}</select></Field>
                    <Field label="Village"><input className={inputClass} maxLength={120} value={c.village} onChange={(e) => patchCase(c.key, { village: e.target.value })} /></Field>
                    <Field label="Onset date"><input type="date" max={today()} className={inputClass} value={c.onset_date} onChange={(e) => patchCase(c.key, { onset_date: e.target.value })} /></Field>
                    <Field label="Test"><select className={inputClass} value={c.test_type} onChange={(e) => patchCase(c.key, { test_type: e.target.value as CaseDraft['test_type'] })}>{(Object.keys(TEST_TYPE_LABEL) as Array<keyof typeof TEST_TYPE_LABEL>).map((k) => <option key={k} value={k}>{TEST_TYPE_LABEL[k]}</option>)}</select></Field>
                    <Field label="Result"><select className={inputClass} value={c.test_result} onChange={(e) => patchCase(c.key, { test_result: e.target.value as CaseDraft['test_result'] })}>{(Object.keys(RESULT_LABEL) as Array<keyof typeof RESULT_LABEL>).map((k) => <option key={k} value={k}>{RESULT_LABEL[k]}</option>)}</select></Field>
                    <Field label="Parasite"><select className={inputClass} value={c.species} onChange={(e) => patchCase(c.key, { species: e.target.value })}><option value="">Not determined</option>{(Object.keys(SPECIES_LABEL) as Array<keyof typeof SPECIES_LABEL>).map((k) => <option key={k} value={k}>{SPECIES_LABEL[k]}</option>)}</select></Field>
                    <Field label="Severity"><select className={inputClass} value={c.severity} onChange={(e) => patchCase(c.key, { severity: e.target.value as CaseDraft['severity'] })}>{(Object.keys(SEVERITY_LABEL) as Array<keyof typeof SEVERITY_LABEL>).map((k) => <option key={k} value={k}>{SEVERITY_LABEL[k]}</option>)}</select></Field>
                    <Field label="Treatment"><select className={inputClass} value={c.treatment} onChange={(e) => patchCase(c.key, { treatment: e.target.value })}><option value="">Not recorded</option>{(Object.keys(TREATMENT_LABEL) as Array<keyof typeof TREATMENT_LABEL>).map((k) => <option key={k} value={k}>{TREATMENT_LABEL[k]}</option>)}</select></Field>
                    <Field label="Outcome"><select className={inputClass} value={c.outcome} onChange={(e) => patchCase(c.key, { outcome: e.target.value as CaseDraft['outcome'] })}>{(Object.keys(OUTCOME_LABEL) as Array<keyof typeof OUTCOME_LABEL>).map((k) => <option key={k} value={k}>{OUTCOME_LABEL[k]}</option>)}</select></Field>
                    {c.sex === 'F' && <label className="flex items-end gap-2 pb-2 text-xs"><input type="checkbox" checked={c.pregnant} onChange={(e) => patchCase(c.key, { pregnant: e.target.checked })} /> Pregnant</label>}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        )}

        <Panel title={f.type === 'weekly' ? '7. Notes' : '4. Notes'}>
          <Field label="Comments" hint={`${f.notes.length} of 4000 characters`}>
            <textarea className={inputClass} rows={4} maxLength={4000} value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Anything the coordinator should know: access problems, local context, actions taken." />
          </Field>
        </Panel>
      </div>

      <aside className="lg:sticky lg:top-4 lg:self-start">
        <Panel title="Summary">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt style={{ color: 'var(--hs-text-3)' }}>Period</dt><dd className="font-semibold">Week {week}</dd></div>
            <div className="flex justify-between"><dt style={{ color: 'var(--hs-text-3)' }}>Tests performed</dt><dd className="font-semibold">{calc.tests ?? '-'}</dd></div>
            <div className="flex justify-between"><dt style={{ color: 'var(--hs-text-3)' }}>Confirmed cases</dt><dd className="font-semibold">{calc.confirmed ?? '-'}</dd></div>
            <div className="flex justify-between"><dt style={{ color: 'var(--hs-text-3)' }}>Positivity</dt><dd className="font-semibold">{calc.positivity === null ? '-' : `${Math.round(calc.positivity * 100)}%`}</dd></div>
            <div className="flex justify-between"><dt style={{ color: 'var(--hs-text-3)' }}>Individual cases</dt><dd className="font-semibold">{cases.length}</dd></div>
          </dl>
          <div className="mt-4 space-y-2">
            {calc.issues.map((m) => <Notice key={m} tone="danger">{m}</Notice>)}
            {calc.hints.map((m) => <Notice key={m} tone="warning">{m}</Notice>)}
            {calc.issues.length === 0 && calc.hints.length === 0 && <p className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--hs-success-fg)' }}><ShieldCheck size={14} aria-hidden="true" /> The numbers are consistent.</p>}
          </div>
          {error && <div className="mt-3"><Notice tone="danger">{error}</Notice></div>}
          {result && (
            <div className="mt-3 space-y-1.5">
              <Pill tone={filterTone(result.filter_status)}>{result.filter_status}</Pill>
              <p className="text-xs" style={{ color: 'var(--hs-text-2)' }}>
                {result.filter_status === 'accepted' && 'Report recorded. Thank you.'}
                {result.filter_status === 'flagged' && `Report recorded and sent for review: ${result.filter_reason ?? ''}`}
                {result.filter_status === 'rejected' && `Report not accepted: ${result.filter_reason ?? ''}`}
              </p>
            </div>
          )}
          <Button className="mt-4 w-full" onClick={submit} loading={pending} disabled={calc.issues.length > 0}>Submit report</Button>
        </Panel>
      </aside>
    </div>
  )
}
