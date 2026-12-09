import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Utensils } from 'lucide-react'
import { useAgents, useGenerateRecipes, useRecipes } from '#/hooks/use-fieldops'
import { RECIPE_TARGETS, RecipeCard } from '#/components/fieldops/RecipeCard'
import { RecipeSendModal } from '#/components/fieldops/RecipeSendModal'
import { regionLabel } from '#/components/fieldops/regions'
import { Button, EmptyState, Field, Loading, Notice, Panel, errorMessage, inputClass, useCanWrite, useIsAdmin } from '#/components/fieldops/ui'

export const Route = createFileRoute('/admin/_admin/regions/$id/insight/recipes')({ component: RegionRecipes })

function RegionRecipes() {
  const regionId = Route.useParams().id
  const name = regionLabel(regionId)
  const canWrite = useCanWrite()
  const admin = useIsAdmin()
  const [target, setTarget] = useState('children_6_23m')
  const [count, setCount] = useState(2)
  const [agent, setAgent] = useState('')
  const [sending, setSending] = useState<number | null>(null)
  const agents = useAgents({ region_id: regionId, active: true })
  const list = useRecipes({ region_id: regionId, limit: 50 })
  const generate = useGenerateRecipes()

  return (
    <div className="space-y-6 pb-10">
      {canWrite && (
        <Panel title={`Generate recipes for ${name}`} icon={<Utensils size={16} aria-hidden="true" />} description="The recipes use the foods of the region and the season, and the predicted malnutrition rate.">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Field label="Target"><select className={inputClass} value={target} onChange={(e) => setTarget(e.target.value)}>{RECIPE_TARGETS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
            <Field label="Number of recipes"><select className={inputClass} value={count} onChange={(e) => setCount(Number(e.target.value))}>{[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}</select></Field>
            <Field label="For agent (optional)"><select className={inputClass} value={agent} onChange={(e) => setAgent(e.target.value)}><option value="">Not assigned</option>{(agents.data?.items ?? []).map((a) => <option key={a.id} value={a.id}>{a.full_name}</option>)}</select></Field>
            <div className="flex items-end"><Button loading={generate.isPending} onClick={() => generate.mutate({ region_id: regionId, target, count, agent_id: agent ? Number(agent) : null })}>Generate</Button></div>
          </div>
          {generate.isError && <div className="mt-3"><Notice tone="danger">{errorMessage(generate.error)}</Notice></div>}
          {generate.isSuccess && <div className="mt-3"><Notice tone="success">{generate.data.items.length} recipe(s) saved below.</Notice></div>}
        </Panel>
      )}

      <Panel title={`Recipes of ${name} (${list.data?.total ?? 0})`} description={admin ? 'Open a recipe for its ingredients and steps, or send it by SMS to the agents of this region.' : 'Open a recipe for its ingredients and steps.'}>
        {list.isLoading && <Loading />}
        {list.isError && <Notice tone="danger">{errorMessage(list.error)}</Notice>}
        {list.data && list.data.items.length === 0 && <EmptyState title="No recipe for this region yet" hint={canWrite ? 'Generate the first recipes with the form above.' : 'A coordinator generates the recipes of a region.'} />}
        <ul className="space-y-4">{list.data?.items.map((r) => <RecipeCard key={r.id} r={r} canSend={admin} onSend={setSending} />)}</ul>
      </Panel>

      {sending !== null && <RecipeSendModal recipeId={sending} onClose={() => setSending(null)} />}
    </div>
  )
}
