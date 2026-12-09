/**
 * src/hooks/use-fieldops.ts
 * React-query hooks for the field operations module.
 */
import { useEffect, useRef } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fieldApi, type AgentAccountInput, type AgentInput, type Kind, type Level, type MapLayer, type ReportFilters, type ReportInput } from '#/lib/api/fieldops'
import { useAuthStore } from '#/stores/auth-store'

const key = {
  all: ['field'] as const,
  dashboard: ['field', 'dashboard'] as const,
  run: ['field', 'run'] as const,
  map: (layer: string) => ['field', 'map', layer] as const,
  region: (id: string) => ['field', 'region', id] as const,
}

function invalidateAll(qc: ReturnType<typeof useQueryClient>) {
  return qc.invalidateQueries({ queryKey: key.all })
}

export function usePredictionStatus() {
  const query = useQuery({
    queryKey: key.run,
    queryFn: fieldApi.predictionStatus,
    refetchInterval: (q) => (q.state.data?.run?.status === 'running' ? 2000 : false),
  })
  const qc = useQueryClient()
  const previous = useRef<string | undefined>(undefined)
  const status = query.data?.run?.status
  useEffect(() => {
    if (previous.current === 'running' && status && status !== 'running') invalidateAll(qc)
    previous.current = status
  }, [status, qc])
  return query
}

export function useRunPredictions() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fieldApi.runPredictions, onSuccess: () => qc.invalidateQueries({ queryKey: key.run }) })
}

export const useDashboardSummary = () => useQuery({ queryKey: key.dashboard, queryFn: fieldApi.dashboard })
export const useRiskMap = (layer: MapLayer) => useQuery({ queryKey: key.map(layer), queryFn: () => fieldApi.map(layer) })
export const useRegionStatus = (id: string) => useQuery({ queryKey: key.region(id), queryFn: () => fieldApi.regionStatus(id) })

export const useAlerts = (params?: Parameters<typeof fieldApi.alerts>[0]) =>
  useQuery({ queryKey: ['field', 'alerts', params], queryFn: () => fieldApi.alerts(params), placeholderData: keepPreviousData })
export const useDispatches = (params?: Parameters<typeof fieldApi.dispatches>[0]) =>
  useQuery({ queryKey: ['field', 'dispatches', params], queryFn: () => fieldApi.dispatches(params), placeholderData: keepPreviousData })

export function useDraftAlert() {
  return useMutation({ mutationFn: (b: { region_id: string; kind: Kind; level: Level; include_recipe: boolean }) => fieldApi.draftAlert(b) })
}
export function useDispatchAlert() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fieldApi.dispatch, onSuccess: () => invalidateAll(qc) })
}

export const useAgents = (params?: Parameters<typeof fieldApi.agents>[0]) =>
  useQuery({ queryKey: ['field', 'agents', params], queryFn: () => fieldApi.agents(params), placeholderData: keepPreviousData })
export function useSaveAgent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: number; body: AgentInput | Partial<AgentInput> }) =>
      id ? fieldApi.updateAgent(id, body) : fieldApi.createAgent(body as AgentInput),
    onSuccess: () => invalidateAll(qc),
  })
}

export const useFieldReports = (params?: ReportFilters) =>
  useQuery({ queryKey: ['field', 'reports', params], queryFn: () => fieldApi.fieldReports(params), placeholderData: keepPreviousData })
export function useCreateFieldReport() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (b: ReportInput) => fieldApi.createFieldReport(b), onSuccess: () => invalidateAll(qc) })
}
export function useReviewFieldReport() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: ({ id, status }: { id: number; status: string }) => fieldApi.reviewFieldReport(id, status), onSuccess: () => invalidateAll(qc) })
}
export function useSimulateSms() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fieldApi.simulateSms, onSuccess: () => invalidateAll(qc) })
}

export const useRecipes = (params?: Parameters<typeof fieldApi.recipes>[0]) =>
  useQuery({ queryKey: ['field', 'recipes', params], queryFn: () => fieldApi.recipes(params), placeholderData: keepPreviousData })
export const useRecipeDraft = (recipeId: number | null) =>
  useQuery({ queryKey: ['field', 'recipe-draft', recipeId], queryFn: () => fieldApi.recipeDraft(recipeId as number), enabled: recipeId !== null, staleTime: 0, gcTime: 0, refetchOnWindowFocus: false })
export function useDispatchRecipe() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fieldApi.dispatchRecipe, onSuccess: () => invalidateAll(qc) })
}
export const useMyRecipes = (enabled = true) => useQuery({ queryKey: ['field', 'me', 'recipes'], queryFn: fieldApi.meRecipes, enabled })

export function useGenerateRecipes() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fieldApi.generateRecipes, onSuccess: () => invalidateAll(qc) })
}

export const useReportCenter = (params?: Parameters<typeof fieldApi.reportCenter>[0]) =>
  useQuery({ queryKey: ['field', 'report-center', params], queryFn: () => fieldApi.reportCenter(params), placeholderData: keepPreviousData })
export const useReportContent = (id?: number) =>
  useQuery({ queryKey: ['field', 'report-content', id], queryFn: () => fieldApi.reportContent(id as number), enabled: id !== undefined })
export function useGenerateReport() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fieldApi.generateReport, onSuccess: () => invalidateAll(qc) })
}

export const useForecast = (regionId: string, days = 7) =>
  useQuery({ queryKey: ['field', 'forecast', regionId, days], queryFn: () => fieldApi.forecast(regionId, days), staleTime: 10 * 60 * 1000, retry: 1 })
export const useClimateHistory = (regionId: string, days: number) =>
  useQuery({ queryKey: ['field', 'history', regionId, days], queryFn: () => fieldApi.history(regionId, days), staleTime: 60 * 60 * 1000, retry: 1 })

export const useStockSummary = () => useQuery({ queryKey: ['field', 'stocks'], queryFn: fieldApi.stocks })
export const useRegionStock = (regionId: string) => useQuery({ queryKey: ['field', 'stock', regionId], queryFn: () => fieldApi.stock(regionId) })
export function useSaveStock() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: ({ regionId, quantities }: { regionId: string; quantities: Record<string, number> }) => fieldApi.saveStock(regionId, quantities), onSuccess: () => invalidateAll(qc) })
}

export const useModels = () =>
  useQuery({
    queryKey: ['field', 'models'],
    queryFn: fieldApi.models,
    refetchInterval: (q) => (q.state.data?.jobs.some((j) => j.status === 'running') ? 3000 : false),
  })
export function useRetrain() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fieldApi.retrain, onSuccess: () => qc.invalidateQueries({ queryKey: ['field', 'models'] }) })
}

/* Report detail ---------------------------------------------------------- */
export const useFieldReport = (id?: number | null, mine = false) =>
  useQuery({
    queryKey: ['field', 'report', mine ? 'mine' : 'all', id],
    queryFn: () => (mine ? fieldApi.meReport(id as number) : fieldApi.fieldReport(id as number)),
    enabled: typeof id === 'number',
  })

export function useCreateAgentAccount() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (body: AgentAccountInput) => fieldApi.createAgentAccount(body), onSuccess: () => invalidateAll(qc) })
}

export function useAgentApproval() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: ({ id, decision }: { id: number; decision: 'approve' | 'reject' }) => fieldApi.agentApproval(id, decision), onSuccess: () => invalidateAll(qc) })
}

/* Field-agent portal ------------------------------------------------------ */
/** Profile of the signed-in account: tells whether it is an approved field agent. */
export function useMe() {
  const authenticated = useAuthStore((s) => s.isAuthenticated)
  return useQuery({ queryKey: ['field', 'me'], queryFn: fieldApi.me, enabled: authenticated, staleTime: 5 * 60_000, retry: false })
}
export function useAgentProfile() {
  const me = useMe()
  const agent = me.data?.agent ?? null
  return { loading: me.isLoading, agent, isAgent: agent !== null && agent.status === 'approved' && agent.active }
}
export const useAgentOverview = (enabled = true) => useQuery({ queryKey: ['field', 'me', 'overview'], queryFn: fieldApi.meOverview, retry: false, enabled })
export const useAgentAlerts = () => useQuery({ queryKey: ['field', 'me', 'alerts'], queryFn: fieldApi.meAlerts, retry: false })
export const useMyReports = (params?: { limit?: number; offset?: number }) =>
  useQuery({ queryKey: ['field', 'me', 'reports', params], queryFn: () => fieldApi.meReports(params), placeholderData: keepPreviousData })
export function useCreateMyReport() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (b: ReportInput) => fieldApi.createMyReport(b), onSuccess: () => invalidateAll(qc) })
}
export const useAgentSignup = () => useMutation({ mutationFn: fieldApi.agentSignup })
