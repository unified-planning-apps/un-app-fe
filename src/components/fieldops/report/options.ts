import type { CaseInput, StockoutCode } from '#/lib/api/fieldops'

export const STOCKOUT_OPTIONS: Array<{ value: StockoutCode; label: string }> = [
  { value: 'rdt', label: 'Rapid diagnostic tests' },
  { value: 'act', label: 'ACT treatment' },
  { value: 'artesunate_iv', label: 'Injectable artesunate' },
  { value: 'paracetamol', label: 'Paracetamol' },
  { value: 'rutf', label: 'RUTF' },
  { value: 'rusf', label: 'RUSF' },
  { value: 'vitamin_a', label: 'Vitamin A' },
  { value: 'bednets', label: 'Bed nets' },
  { value: 'gloves', label: 'Gloves' },
  { value: 'other', label: 'Other supplies' },
]
export const STOCKOUT_LABEL = Object.fromEntries(STOCKOUT_OPTIONS.map((o) => [o.value, o.label])) as Record<StockoutCode, string>

export const SEX_LABEL: Record<CaseInput['sex'], string> = { M: 'Male', F: 'Female', U: 'Unknown' }
export const TEST_TYPE_LABEL: Record<CaseInput['test_type'], string> = { rdt: 'Rapid test (RDT)', microscopy: 'Microscopy', none: 'No test (clinical)' }
export const RESULT_LABEL: Record<CaseInput['test_result'], string> = { positive: 'Positive', negative: 'Negative', not_done: 'Not done' }
export const SPECIES_LABEL: Record<NonNullable<CaseInput['species']>, string> = { falciparum: 'P. falciparum', vivax: 'P. vivax', mixed: 'Mixed', other: 'Other', unknown: 'Unknown' }
export const SEVERITY_LABEL: Record<CaseInput['severity'], string> = { uncomplicated: 'Uncomplicated', severe: 'Severe' }
export const TREATMENT_LABEL: Record<NonNullable<CaseInput['treatment']>, string> = { act: 'ACT', artesunate_iv: 'Injectable artesunate', none: 'None', other: 'Other' }
export const OUTCOME_LABEL: Record<CaseInput['outcome'], string> = { recovering: 'Recovering', referred: 'Referred', died: 'Died', unknown: 'Unknown' }
export const AGE_GROUPS = [
  { key: 'u5', label: 'Under 5 years' },
  { key: 'age5_14', label: '5 to 14 years' },
  { key: 'age15p', label: '15 years and over' },
] as const

export function isoWeek(date: Date): number {
  const t = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day)
  const start = new Date(Date.UTC(t.getUTCFullYear(), 0, 1))
  return Math.ceil(((t.getTime() - start.getTime()) / 86_400_000 + 1) / 7)
}

export function formatAge(months?: number | null): string {
  if (months === null || months === undefined) return '-'
  if (months < 24) return `${months} mo`
  const years = Math.floor(months / 12)
  const rest = months % 12
  if (months < 60 && rest > 0) return `${years} y ${rest} mo`
  return `${years} y`
}
