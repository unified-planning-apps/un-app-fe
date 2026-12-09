import { createFileRoute } from '@tanstack/react-router'
import { Salad } from 'lucide-react'
import { useMyRecipes } from '#/hooks/use-fieldops'
import type { MyRecipe } from '#/lib/api/fieldops'
import { recipeSteps } from '#/components/fieldops/RecipeCard'
import { EmptyState, Loading, Notice, PageHeader, Panel, errorMessage, fmtDateTime } from '#/components/fieldops/ui'

export const Route = createFileRoute('/admin/_admin/agent/recipes')({ component: AgentRecipes })

const ingredientText = (i: MyRecipe['ingredients'][number]) => (typeof i === 'string' ? i : [i.item, i.quantity].filter(Boolean).join(' - '))

const w = { ingredients: 'Ingredients', preparation: 'Preparation', value: 'Nutritional value. ', received: 'Received' }

function AgentRecipes() {
  const data = useMyRecipes()
  if (data.isLoading) return <Loading rows={4} />
  if (data.isError || !data.data) return <Notice tone="warning">{data.isError ? errorMessage(data.error) : 'No data.'}</Notice>
  const items = data.data.items
  return (
    <div className="space-y-6 pb-10">
      <PageHeader title="Recipes" subtitle="Nutrition recipes your coordinator sent you by SMS, with the full text." />
      {items.length === 0 ? (
        <Panel><EmptyState icon={<Salad size={20} />} title="No recipe yet" hint="When a coordinator sends you a recipe by SMS, it appears here with its ingredients and steps." /></Panel>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {items.map((rec) => {
            const r = rec
            const steps = recipeSteps(r.preparation)
            return (
              <li key={`${rec.id}-${rec.sent_at}`} className="hs-card p-5">
                <p className="text-[15px] font-bold" style={{ color: 'var(--hs-text)' }}>{r.name}</p>
                <p className="mt-1 text-xs" style={{ color: 'var(--hs-text-3)' }}>{w.received} {fmtDateTime(r.sent_at)}</p>
                <p className="mb-2 mt-4 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--hs-text-3)' }}>{w.ingredients}</p>
                <ul className="flex flex-wrap gap-2">
                  {r.ingredients.map((i, k) => <li key={k} className="rounded-full border px-3 py-1 text-xs font-medium" style={{ borderColor: 'var(--hs-line)', background: 'var(--hs-surface-2)', color: 'var(--hs-text)' }}>{ingredientText(i)}</li>)}
                </ul>
                {steps.length > 0 && (
                  <>
                    <p className="mb-2 mt-4 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--hs-text-3)' }}>{w.preparation}</p>
                    <ol className="list-decimal space-y-1 pl-5 text-sm" style={{ color: 'var(--hs-text-2)' }}>{steps.map((s, k) => <li key={k}>{s}</li>)}</ol>
                  </>
                )}
                {r.nutritional_value && <div className="mt-4 rounded-xl p-3 text-sm" style={{ background: 'var(--hs-accent-soft)', color: 'var(--hs-text)' }}><span className="font-semibold">{w.value}</span>{r.nutritional_value}</div>}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
