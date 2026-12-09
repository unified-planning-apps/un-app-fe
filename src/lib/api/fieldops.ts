/**
 * src/lib/api/fieldops.ts
 * Client for the field operations backend module (/api/v1/field/*).
 */
import { apiClient, type QueryParams } from './client'
import { env } from '#/env'
import { useAuthStore } from '#/stores/auth-store'

export type Level = 'VERT' | 'JAUNE' | 'ORANGE' | 'ROUGE'
export const LEVELS: Level[] = ['VERT', 'JAUNE', 'ORANGE', 'ROUGE']
export const LEVEL_LABEL: Record<Level, string> = { VERT: 'Low', JAUNE: 'Moderate', ORANGE: 'High', ROUGE: 'Very high' }
export const LEVEL_COLOR: Record<Level, string> = { VERT: '#2E7D32', JAUNE: '#F9A825', ORANGE: '#EF6C00', ROUGE: '#C62828' }
export const NO_DATA_COLOR = '#9AA4B2'

export type Kind = 'malaria' | 'nutrition'

export interface Snapshot {
  level: Level | null
  score: number | null
  value: number | null
  payload: Record<string, any>
  created_at: string
  run_id: number | null
}

export interface PredictionRun {
  id: number
  status: 'running' | 'done' | 'partial'
  triggered_by: string | null
  regions_total: number
  regions_done: number
  regions_failed: number
  started_at: string
  finished_at: string | null
}

export interface MapRegion {
  region_id: string
  name: string
  latitude: number | null
  longitude: number | null
  population: number | null
  level: Level | null
  level_label: string | null
  color: string | null
  malaria_level: Level | null
  malaria_score: number | null
  nutrition_level: Level | null
  gam_pct: number | null
  covered: boolean | null
  /** True when the model needs weekly observations that are not in the database yet: no level is shown. */
  insufficient_data: boolean
  value: number | null
  t: number | null
  climate: RegionClimate | null
}

export interface RegionClimate {
  temp_mean_c: number | null
  rain_7d_mm: number | null
  rain_28d_mm: number | null
  rain_week_avg_mm: number | null
  humidity_pct: number | null
  rain_forecast_7d_mm: number | null
  observed_until: string
  suitability: number | null
  source: string
}

export type MapLayer = 'combined' | 'malaria' | 'nutrition' | 'suitability' | 'rainfall' | 'temperature'
export interface MapScale { kind: 'risk' | 'suit' | 'rain' | 'temp'; label: string; unit: string; min: number; max: number }
export interface MapResponse {
  layer: MapLayer
  regions: MapRegion[]
  scale: MapScale
  climate_date: string | null
  demo_data: boolean
  legend: Array<{ level: Level; label: string; color: string }>
}

export interface TopRegion {
  region_id: string
  name: string
  combined_level: Level
  malaria_level: Level | null
  malaria_score: number | null
  nutrition_level: Level | null
  gam_pct: number | null
}

export interface AlertRow {
  id: number
  region_id: string
  region_name: string
  kind: Kind
  level: Level
  score: number | null
  headline: string
  status: 'open' | 'dispatched' | 'closed'
  details: Record<string, any>
  dispatch_count: number
  created_at: string
  updated_at: string
}

export interface DispatchRow {
  id: number
  alert_id: number | null
  region_id: string
  region_name: string
  kind: Kind | 'recipe' | null
  level: Level | null
  message: string
  sent_by: string | null
  created_at: string
  delivered: number
  recipients: number
  agents: string | null
}

export interface RunPoint { run_id: number; at: string; malaria_high: number; nutrition_crisis: number; mean_malaria_score: number | null }

export interface DashboardSummary {
  history: RunPoint[]
  deltas: { malaria_high: number; nutrition_crisis: number } | null
  last_run: PredictionRun | null
  regions_total: number
  regions_covered: number
  malaria_high_risk_regions: number
  nutrition_crisis_regions: number
  regions_by_level: Record<Level, number>
  alerts: Record<string, number>
  alerts_open: number
  field_reports_7d: { total: number; accepted: number; flagged: number; rejected: number }
  active_agents: number
  top_regions: TopRegion[]
  recent_alerts: Array<{ id: number; region_id: string; kind: Kind; level: Level; headline: string; status: string; updated_at: string }>
  recent_dispatches: Array<{ id: number; region_id: string; kind: Kind | 'recipe' | null; level: Level | null; sent_by: string | null; created_at: string; delivered: number; recipients: number }>
}

export interface Agent {
  id: number
  full_name: string
  phone: string
  region_id: string
  role: string
  email: string | null
  active: boolean
  created_at: string
  reports_total: number
  reports_accepted: number
  reports_flagged: number
  reports_rejected: number
  last_report: string | null
  alerts_received: number
  status: 'pending' | 'approved' | 'rejected'
  origin: 'admin' | 'signup'
  user_id: number | null
  /** Username of the sign-in account of this agent, when he has one. */
  account_username?: string | null
  facility: string | null
  district: string | null
  commune: string | null
}

export interface AgentInput {
  full_name: string
  phone: string
  region_id: string
  role?: string
  email?: string | null
  active?: boolean
}

export interface FieldReport {
  id: number
  region_id: string
  agent_id: number | null
  agent_name: string | null
  source: 'SMS' | 'WEB'
  sender_phone: string | null
  report_date: string
  iso_year: number
  iso_week: number
  cases_confirmed: number | null
  tests_done: number | null
  deaths: number | null
  notes: string | null
  raw_text: string | null
  filter_status: 'accepted' | 'flagged' | 'rejected'
  filter_reason: string | null
  review_status: 'pending' | 'reviewed' | 'resolved'
  created_at: string
  report_type: 'weekly' | 'event'
  district: string | null
  commune: string | null
  village: string | null
  facility: string | null
  tests_rdt: number | null
  tests_microscopy: number | null
  positive_rdt: number | null
  positive_microscopy: number | null
  clinical_cases: number | null
  severe_cases: number | null
  referrals: number | null
  pregnant_cases: number | null
  act_treated: number | null
  cases_by_age_sex: AgeSex | null
  screened_muac: number | null
  sam_cases: number | null
  mam_cases: number | null
  oedema_cases: number | null
  nutrition_referrals: number | null
  stockouts: StockoutCode[]
  event_summary: string | null
  submitted_by: string | null
  cases_listed: number
}

export interface ReportFilters {
  region_id?: string
  agent_id?: number
  source?: string
  filter_status?: string
  review_status?: string
  date_from?: string
  date_to?: string
  q?: string
  limit?: number
  offset?: number
}

export type StockoutCode = 'rdt' | 'act' | 'artesunate_iv' | 'paracetamol' | 'rutf' | 'rusf' | 'vitamin_a' | 'bednets' | 'gloves' | 'other'
export interface AgeSexCell { m: number; f: number }
export interface AgeSex { u5: AgeSexCell; age5_14: AgeSexCell; age15p: AgeSexCell }

export interface CaseInput {
  age_months?: number | null
  sex: 'M' | 'F' | 'U'
  pregnant?: boolean | null
  village?: string | null
  test_type: 'rdt' | 'microscopy' | 'none'
  test_result: 'positive' | 'negative' | 'not_done'
  species?: 'falciparum' | 'vivax' | 'mixed' | 'other' | 'unknown' | null
  severity: 'uncomplicated' | 'severe'
  treatment?: 'act' | 'artesunate_iv' | 'none' | 'other' | null
  outcome: 'recovering' | 'referred' | 'died' | 'unknown'
  onset_date?: string | null
  notes?: string | null
}
export interface CaseRow extends CaseInput { id: number }

export interface ReportInput {
  region_id: string
  agent_id?: number | null
  report_type?: 'weekly' | 'event'
  report_date?: string | null
  district?: string | null
  commune?: string | null
  village?: string | null
  facility?: string | null
  cases_confirmed?: number | null
  tests_done?: number | null
  tests_rdt?: number | null
  tests_microscopy?: number | null
  positive_rdt?: number | null
  positive_microscopy?: number | null
  clinical_cases?: number | null
  severe_cases?: number | null
  deaths?: number
  referrals?: number | null
  pregnant_cases?: number | null
  act_treated?: number | null
  cases_by_age_sex?: AgeSex | null
  screened_muac?: number | null
  sam_cases?: number | null
  mam_cases?: number | null
  oedema_cases?: number | null
  nutrition_referrals?: number | null
  stockouts?: StockoutCode[]
  event_summary?: string | null
  notes?: string | null
  cases?: CaseInput[]
}
/** Kept for the previous quick form. */
export type WebReportInput = ReportInput

export interface ReportSubmitResult {
  id: number
  filter_status: 'accepted' | 'flagged' | 'rejected'
  filter_reason: string | null
  report_type: 'weekly' | 'event'
  synced_to_observations: boolean
  cases_confirmed: number
  tests_done: number
  region_id: string
}

export interface ReportDetail extends FieldReport {
  cases: CaseRow[]
  cases_visible: boolean
}

export interface AgentProfile {
  id: number
  full_name: string
  phone: string
  region_id: string
  active: boolean
  status: 'pending' | 'approved' | 'rejected'
  origin: 'admin' | 'signup'
  facility: string | null
  district: string | null
  commune: string | null
  email: string | null
}

export interface MeResponse {
  user: { id: string | null; username: string; role: string; region: string | null }
  agent: AgentProfile | null
  region: { id: string; name: string } | null
}

export interface AgentOverview {
  agent: AgentProfile
  region: { id: string; name: string }
  risk: Partial<Record<Kind, { level: Level | null; score: number | null; value: number | null; created_at: string }>>
  alerts: Array<{ id: number; kind: Kind; level: Level; headline: string; status: string; updated_at: string }>
  weekly: Array<{ iso_year: number; iso_week: number; cases: number; tests: number; deaths: number; reports: number }>
  my_reports: { accepted: number; flagged: number; rejected: number }
  last_report: { id: number; report_date: string; iso_week: number; filter_status: string; report_type: string } | null
  current_week: { iso_year: number; iso_week: number; submitted: boolean }
}

export interface AgentAlerts {
  alerts: Array<{ id: number; kind: Kind; level: Level; headline: string; status: string; created_at: string; updated_at: string }>
  messages: Array<{ id: number; kind: Kind | 'recipe' | null; level: Level | null; message: string; created_at: string; status: string }>
}

export interface AgentSignupInput {
  full_name: string
  username: string
  email: string
  password: string
  phone: string
  region_id: string
  facility?: string | null
  district?: string | null
  commune?: string | null
  invite_code?: string | null
}

export interface Recipe {
  id: number
  region_id: string
  region_name: string
  agent_id: number | null
  agent_name: string | null
  dispatched_to: string | null
  dispatch_id: number | null
  sent_at: string | null
  sent_count: number
  name: string
  target_population: string | null
  ingredients: Array<{ item?: string; quantity?: string } | string>
  preparation: string | null
  nutritional_value: string | null
  source: 'openai' | 'fallback'
  context: { gam_pct?: number | null; season?: string; foods?: string[] }
  created_by: string | null
  created_at: string
}

export interface ArchivedReport {
  id: number
  report_type: string
  title: string
  region_id: string | null
  period_start: string | null
  period_end: string | null
  created_by: string | null
  created_at: string
}

export interface ReportContent {
  title: string
  scope: string
  generated_at: string
  model_notice: string
  period: { start: string; end: string }
  sections: Array<{ heading: string; table: { columns: string[]; rows: Array<Array<string | number>> } }>
}

export interface StockItem { code: string; label: string; unit: string; quantity: number; updated_at: string | null; updated_by: string | null }
export interface RegionStock {
  region_id: string
  recorded: boolean
  items: StockItem[]
  sam_coverage_days: number | null
  mam_coverage_days: number | null
  sam_status: string
  mam_status: string
  expected_sam_children: number | null
  expected_mam_children: number | null
  assumptions: Record<string, number | string>
}
export interface StockSummaryRow {
  region_id: string
  name: string
  recorded: boolean
  sam_coverage_days: number | null
  mam_coverage_days: number | null
  sam_status: string
  mam_status: string
}

export interface ForecastDay {
  date: string
  temp_max_c: number | null
  temp_min_c: number | null
  precipitation_mm: number | null
  precipitation_probability_pct: number | null
  wind_max_kmh: number | null
  humidity_mean_pct: number | null
}
export interface HistoryRecord {
  date: string
  temp_mean_c: number
  temp_min_c: number | null
  temp_max_c: number | null
  precipitation_mm: number | null
  humidity_pct: number | null
  wind_kmh: number | null
}

export interface RegionStatus {
  region: { id: string; name: string; capital: string | null; population: number | null; latitude: number | null; longitude: number | null }
  malaria: Snapshot | null
  nutrition: Snapshot | null
  combined_level: Level | null
  alerts: Array<{ id: number; kind: Kind; level: Level; score: number | null; headline: string; status: string; updated_at: string }>
  agents: Array<{ id: number; full_name: string; phone: string; role: string }>
  recent_dispatches: Array<{ id: number; kind: Kind | null; level: Level | null; message: string; sent_by: string | null; created_at: string; delivered: number; recipients: number }>
  /** The last twelve runs of this region, oldest first. */
  history: { malaria: PredictionPoint[]; nutrition: PredictionPoint[] }
}

export interface PredictionPoint { at: string; level: Level; score: number | null; value: number | null }

export interface AgentAccountInput {
  full_name: string
  phone: string
  username: string
  email: string
  password: string
  region_id: string
  facility?: string | null
}

export interface ModelInfo {
  name: string
  label: string
  loaded: boolean
  version: string | null
  metrics: Record<string, unknown>
  feature_count: number
  regions_covered: number | null
  trained_at: string | null
  trained_on_synthetic_data: boolean
  data_note: string
}
export interface ModelJob { id: number; model_name: string; status: string; started_by: string | null; log_tail: string | null; started_at: string; finished_at: string | null }

export interface RecipeSmsDraft {
  recipe_id: number
  recipe_name: string
  region_id: string
  region_name: string
  message: string
  /** English reading of the SMS, for the coordinator. It is never sent. */
  length: number
  segments: number
  agents: Array<{ id: number; full_name: string; phone: string }>
}

export interface MyRecipe {
  id: number
  name: string
  target_population: string | null
  ingredients: Array<{ item?: string; quantity?: string } | string>
  preparation: string | null
  nutritional_value: string | null
  sent_at: string
  sms_status: 'queued' | 'failed'
}

export interface DispatchResult {
  dispatch_id: number
  recipients: number
  delivered: number
  failed: number
  results: Array<{ agent_id: number; agent_name: string; phone: string; status: 'queued' | 'failed'; error: string | null }>
}

const f = (path: string) => `/field${path}`
const q = (params?: object) => params as QueryParams | undefined

export const fieldApi = {
  runPredictions: () => apiClient.post<{ run_id: number; status: string; already_running: boolean }>(f('/predictions/run')),
  predictionStatus: () => apiClient.get<{ run: PredictionRun | null }>(f('/predictions/status')),
  dashboard: () => apiClient.get<DashboardSummary>(f('/dashboard/summary')),
  map: (layer: MapLayer) => apiClient.get<MapResponse>(f('/map/risk'), { params: { layer } }),
  regionStatus: (id: string) => apiClient.get<RegionStatus>(f(`/regions/${id}/status`)),

  alerts: (params?: { status?: string; region_id?: string; kind?: string; level?: string; limit?: number; offset?: number }) =>
    apiClient.get<{ total: number; items: AlertRow[] }>(f('/alerts'), { params: q(params) }),
  draftAlert: (body: { region_id: string; kind: Kind; level: Level; include_recipe: boolean }) =>
    apiClient.post<{ message: string; length: number; precautions: string[]; recipe: { id: number; name: string } | null }>(f('/alerts/draft'), body),
  dispatch: (body: { alert_id?: number | null; region_id: string; kind: Kind; level: Level; message: string; message_edited?: boolean; agent_ids: number[]; recipe_ids: number[] }) =>
    apiClient.post<DispatchResult>(f('/alerts/dispatch'), body),
  dispatches: (params?: { region_id?: string; kind?: string; agent_id?: number; date_from?: string; date_to?: string; limit?: number; offset?: number }) =>
    apiClient.get<{ total: number; items: DispatchRow[] }>(f('/dispatches'), { params: q(params) }),

  agents: (params?: { region_id?: string; active?: boolean; q?: string; approval?: string }) =>
    apiClient.get<{ items: Agent[] }>(f('/agents'), { params: q(params) }),
  createAgent: (body: AgentInput) => apiClient.post<{ id: number; phone: string }>(f('/agents'), body),
  updateAgent: (id: number, body: Partial<AgentInput>) => apiClient.put<{ id: number }>(f(`/agents/${id}`), body),
  /** An agent account (sign-in + agent profile), approved, attached to the region given in the body. */
  createAgentAccount: (body: AgentAccountInput) => apiClient.post<{ agent_id: number; user_id: number; username: string; region_id: string; phone: string }>(f('/agents/accounts'), body),

  fieldReports: (params?: ReportFilters) => apiClient.get<{ total: number; items: FieldReport[] }>(f('/field-reports'), { params: q(params) }),
  fieldReport: (id: number) => apiClient.get<ReportDetail>(f(`/field-reports/${id}`)),
  createFieldReport: (body: ReportInput) => apiClient.post<ReportSubmitResult>(f('/field-reports'), body),
  agentApproval: (id: number, decision: 'approve' | 'reject') => apiClient.post<{ id: number; status: string }>(f(`/agents/${id}/approval`), { decision }),

  agentSignup: (body: AgentSignupInput) => apiClient.post<{ status: string; message: string }>(f('/agent-signup'), body, { skipAuth: true }),
  me: () => apiClient.get<MeResponse>(f('/me')),
  meOverview: () => apiClient.get<AgentOverview>(f('/me/overview')),
  meAlerts: () => apiClient.get<AgentAlerts>(f('/me/alerts')),
  meRecipes: () => apiClient.get<{ items: MyRecipe[] }>(f('/me/recipes')),
  recipeDraft: (recipeId: number) => apiClient.get<RecipeSmsDraft>(f(`/recipes/${recipeId}/sms-draft`)),
  dispatchRecipe: (body: { recipe_id: number; message: string; message_edited?: boolean; agent_ids: number[] }) =>
    apiClient.post<DispatchResult>(f('/recipes/dispatch'), body),
  meReports: (params?: { limit?: number; offset?: number }) => apiClient.get<{ total: number; items: FieldReport[] }>(f('/me/reports'), { params: q(params) }),
  meReport: (id: number) => apiClient.get<ReportDetail>(f(`/me/reports/${id}`)),
  createMyReport: (body: ReportInput) => apiClient.post<ReportSubmitResult>(f('/me/reports'), body),
  reviewFieldReport: (id: number, review_status: string) => apiClient.patch<{ id: number }>(f(`/field-reports/${id}`), { review_status }),
  simulateSms: (body: { phone: string; text: string; send_reply: boolean }) =>
    apiClient.post<{ result: { id: number; filter_status: string; filter_reason: string | null; region_id: string }; reply_text: string | null; reply_sent: boolean }>(f('/sms/simulate'), body),

  recipes: (params?: { region_id?: string; agent_id?: number; source?: string; date_from?: string; date_to?: string; q?: string; limit?: number; offset?: number }) =>
    apiClient.get<{ total: number; items: Recipe[] }>(f('/recipes'), { params: q(params) }),
  generateRecipes: (body: { region_id: string; target: string; count: number; agent_id?: number | null }) =>
    apiClient.post<{ items: Array<{ id: number; name: string; source: string }> }>(f('/recipes/generate'), body),

  reportCenter: (params?: { report_type?: string; region_id?: string; date_from?: string; date_to?: string; q?: string; limit?: number; offset?: number }) =>
    apiClient.get<{ total: number; types: Record<string, string>; items: ArchivedReport[] }>(f('/report-center'), { params: q(params) }),
  generateReport: (body: { report_type: string; region_id?: string | null; period_start?: string | null; period_end?: string | null }) =>
    apiClient.post<{ id: number; title: string }>(f('/report-center/generate'), body),
  reportContent: (id: number) => apiClient.get<ReportContent>(f(`/report-center/${id}`)),

  forecast: (regionId: string, days = 7) =>
    apiClient.get<{ source: string; days: ForecastDay[]; flags: Array<{ date: string; type: string }> }>(f(`/weather/${regionId}/forecast`), { params: { days } }),
  history: (regionId: string, days = 30) =>
    apiClient.get<{ source: string; records: HistoryRecord[] }>(f(`/weather/${regionId}/history`), { params: { days } }),

  stocks: () => apiClient.get<{ assumptions: Record<string, number | string>; items: StockSummaryRow[] }>(f('/stocks')),
  stock: (regionId: string) => apiClient.get<RegionStock>(f(`/stocks/${regionId}`)),
  saveStock: (regionId: string, quantities: Record<string, number>) => apiClient.put<{ saved: number }>(f(`/stocks/${regionId}`), { quantities }),

  models: () => apiClient.get<{ models: ModelInfo[]; data_notice: string; jobs: ModelJob[] }>(f('/models')),
  retrain: (name: string) => apiClient.post<{ job_id: number; status: string; already_running: boolean }>(f(`/models/${name}/retrain`)),
}

/** Download a protected file (PDF, CSV) using the current session token. */
export async function downloadFile(path: string, params: object | undefined, filename: string): Promise<void> {
  const url = apiClient.url(path, params as QueryParams | undefined)
  const token = useAuthStore.getState().accessToken
  const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!response.ok) throw new Error(`Download failed (${response.status})`)
  const blob = await response.blob()
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(link.href)
}

export const reportDownloadPath = (id: number) => f(`/report-center/${id}/download`)
export const fieldReportsExportPath = f('/field-reports/export')
export const apiBaseUrl = env.VITE_API_BASE_URL
