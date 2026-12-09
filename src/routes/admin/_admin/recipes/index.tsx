import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Utensils } from 'lucide-react'
import { useAgents, useGenerateRecipes, useRecipes } from '#/hooks/use-fieldops'
import { regionOptions } from '#/components/fieldops/regions'
import { RECIPE_TARGETS, RecipeCard } from '#/components/fieldops/RecipeCard'
import { RecipeSendModal } from '#/components/fieldops/RecipeSendModal'
import { Button, EmptyState, Field, Loading, Notice, PageHeader, Panel, errorMessage, inputClass, useCanWrite, useDebounced, useIsAdmin } from '#/components/fieldops/ui'

export const Route = createFileRoute('/admin/_admin/recipes/')({ component: RecipesPage })

function RecipesPage() {
  const canWrite = useCanWrite()
  const admin = useIsAdmin()
  const [region, setRegion] = useState('')
  const [agent, setAgent] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [q, setQ] = useState('')
  const dq = useDebounced(q)
  const [gRegion, setGRegion] = useState('MDG-SOF')
  const [gTarget, setGTarget] = useState('children_6_23m')
  const [gCount, setGCount] = useState(2)
  const [gAgent, setGAgent] = useState('')
  const [sending, setSending] = useState<number | null>(null)

  const allAgents = useAgents({ active: true })
  const regionAgents = useAgents({ region_id: gRegion, active: true })
  const list = useRecipes({ region_id: region || undefined, agent_id: agent ? Number(agent) : undefined, date_from: from || undefined, date_to: to || undefined, q: dq || undefined })
  const generate = useGenerateRecipes()

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Nutrition Recipes"
        subtitle="Recipes generated for each region, kept as a history. Send any recipe by SMS to the agents of its region."
        actions={<a href="/admin/recipes/catalogue" className="hs-btn" data-variant="secondary" data-size="sm">Reference catalogue</a>}
      />

      {canWrite && (
        <Panel title="Generate recipes" icon={<Utensils size={16} aria-hidden="true" />}>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Field label="Region"><select className={inputClass} value={gRegion} onChange={(e) => { setGRegion(e.target.value); setGAgent('') }}>{regionOptions().map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
            <Field label="Target"><select className={inputClass} value={gTarget} onChange={(e) => setGTarget(e.target.value)}>{RECIPE_TARGETS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
            <Field label="Number of recipes"><select className={inputClass} value={gCount} onChange={(e) => setGCount(Number(e.target.value))}>{[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}</select></Field>
            <Field label="For agent (optional)"><select className={inputClass} value={gAgent} onChange={(e) => setGAgent(e.target.value)}><option value="">Not assigned</option>{(regionAgents.data?.items ?? []).map((a) => <option key={a.id} value={a.id}>{a.full_name}</option>)}</select></Field>
            <div className="flex items-end"><Button loading={generate.isPending} onClick={() => generate.mutate({ region_id: gRegion, target: gTarget, count: gCount, agent_id: gAgent ? Number(gAgent) : null })}>Generate</Button></div>
          </div>
          {generate.isError && <div className="mt-3"><Notice tone="danger">{errorMessage(generate.error)}</Notice></div>}
          {generate.isSuccess && <div className="mt-3"><Notice tone="success">{generate.data.items.length} recipe(s) saved to the history below.</Notice></div>}
        </Panel>
      )}

      <Panel title={`Recipe history (${list.data?.total ?? 0})`}>
        <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
          <Field label="Region"><select className={inputClass} value={region} onChange={(e) => setRegion(e.target.value)}><option value="">All</option>{regionOptions().map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
          <Field label="Agent"><select className={inputClass} value={agent} onChange={(e) => setAgent(e.target.value)}><option value="">All</option>{(allAgents.data?.items ?? []).map((a) => <option key={a.id} value={a.id}>{a.full_name}</option>)}</select></Field>
          <Field label="From"><input type="date" className={inputClass} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="To"><input type="date" className={inputClass} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
          <Field label="Search"><input className={inputClass} value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        </div>
        {list.isLoading && <Loading />}
        {list.isError && <Notice tone="danger">{errorMessage(list.error)}</Notice>}
        {list.data && list.data.items.length === 0 && <EmptyState title="No recipe matches these filters" hint="Recipes are saved each time they are generated or attached to an SMS alert." />}
        <ul className="space-y-4">{list.data?.items.map((r) => <RecipeCard key={r.id} r={r} canSend={admin} onSend={setSending} />)}</ul>
      </Panel>

      {sending !== null && <RecipeSendModal recipeId={sending} onClose={() => setSending(null)} />}
    </div>
  )
}
