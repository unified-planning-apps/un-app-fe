/**
 * src/components/fieldops/RecipeCard.tsx
 * One generated recipe: status of its SMS dispatch, expandable ingredients and steps, and, for an administrator,
 * the button that sends it to the agents of its region.
 */
import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronDown, Send } from 'lucide-react'
import type { Recipe } from '#/lib/api/fieldops'
import { targetLabel } from './labels'
import { Button, Pill, fmtDateTime } from './ui'

export const RECIPE_TARGETS = [['children_6_23m', 'Children 6 to 23 months'], ['children_2_5y', 'Children 2 to 5 years'], ['pregnant_women', 'Pregnant and breastfeeding women'], ['family', 'Family']]

const ingredientText = (i: Recipe['ingredients'][number]) => (typeof i === 'string' ? i : [i.item, i.quantity].filter(Boolean).join(' - '))
const NUMBERED_STEP = /(?:^|\s)\d{1,2}[.)]\s+/g

/**
 * The preparation as a list of steps. A text numbered by its author ("1. Peel. 2. Boil.") gives one step per number
 * (the numbers are dropped: the list numbers them again); plain text is cut at the end of each sentence, but not
 * inside "1.5 kg" or "approx. 20 minutes".
 */
export function recipeSteps(text: string | null | undefined): string[] {
  const clean = (text ?? '').replace(/\s+/g, ' ').trim()
  if (!clean) return []
  const padded = ` ${clean}`
  const numbered = padded.match(NUMBERED_STEP)
  const parts = numbered && numbered.length >= 2 ? padded.split(NUMBERED_STEP) : clean.replace(/([.!?])\s+(?=[A-ZÀ-ÖØ-Þ])/g, '$1\u0000').split('\u0000')
  return parts.map((part) => part.replace(/^[\s\-\u2022]+/, '').trim()).filter((part) => /[A-Za-zÀ-ÿ]/.test(part))
}

export function RecipeCard({ r, canSend, onSend }: { r: Recipe; canSend: boolean; onSend: (id: number) => void }) {
  const [open, setOpen] = useState(false)
  const reduce = useReducedMotion()
  const steps = recipeSteps(r.preparation)
  const sent = r.dispatch_id !== null && r.sent_count > 0
  return (
    <li className="hs-card p-5" data-hover="true">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[15px] font-bold" style={{ color: 'var(--hs-text)' }}>{r.name}</p>
          <p className="mt-1 text-xs" style={{ color: 'var(--hs-text-3)' }}>
            {r.region_name} - {targetLabel(r.target_population)} - {fmtDateTime(r.created_at)}
          </p>
        </div>
        <div className="ml-auto flex flex-col items-end gap-3" data-slot="recipe-status">
          <div className="flex flex-wrap items-center justify-end gap-2">
            {r.context.gam_pct != null && <Pill tone="warning">GAM {Number(r.context.gam_pct).toFixed(1)}%</Pill>}
            {sent ? <Pill tone="success">Sent to {r.sent_count} agent{r.sent_count > 1 ? 's' : ''}, {fmtDateTime(r.sent_at)}</Pill> : <Pill tone="neutral">Not sent</Pill>}
          </div>
          {canSend && (
            <Button size="sm" variant={sent ? 'secondary' : 'primary'} onClick={() => onSend(r.id)}>
              <Send size={14} aria-hidden="true" /> {sent ? 'Send again' : 'Send to agents'}
            </Button>
          )}
        </div>
      </div>

      <p className="mt-2 text-xs" style={{ color: 'var(--hs-text-3)' }}>
        Requested by {r.created_by ?? 'system'}{r.agent_name ? ` for agent ${r.agent_name}` : ''}{r.dispatched_to ? `. Last SMS to ${r.dispatched_to}` : ''}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className="inline-flex items-center gap-1 text-sm font-semibold" style={{ color: 'var(--hs-accent)' }} onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? 'Hide details' : 'Show details'}
          <ChevronDown size={15} aria-hidden="true" style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform 160ms' }} />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="details" className="overflow-hidden"
            initial={reduce ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="mt-4 space-y-4 border-t pt-4" style={{ borderColor: 'var(--hs-line)' }}>
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--hs-text-3)' }}>Ingredients</p>
                <ul className="flex flex-wrap gap-2">
                  {r.ingredients.map((i, k) => (
                    <li key={k} className="rounded-full border px-3 py-1 text-xs font-medium" style={{ borderColor: 'var(--hs-line)', background: 'var(--hs-surface-2)', color: 'var(--hs-text)' }}>{ingredientText(i)}</li>
                  ))}
                </ul>
              </div>
              {steps.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--hs-text-3)' }}>Preparation</p>
                  <ol className="list-decimal space-y-1 pl-5 text-sm" style={{ color: 'var(--hs-text-2)' }}>{steps.map((s, k) => <li key={k}>{s}</li>)}</ol>
                </div>
              )}
              {r.nutritional_value && (
                <div className="rounded-xl p-3 text-sm" style={{ background: 'var(--hs-accent-soft)', color: 'var(--hs-text)' }}>
                  <span className="font-semibold">Nutritional value. </span>{r.nutritional_value}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  )
}

