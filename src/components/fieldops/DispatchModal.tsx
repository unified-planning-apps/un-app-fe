/**
 * src/components/fieldops/DispatchModal.tsx
 * Compose, review and send an SMS alert to the agents assigned to a region.
 * Built on the application Dialog (focus trap, Escape to close). Sending is
 * irreversible, so it requires an explicit confirmation step.
 */
import { useEffect, useMemo, useState } from 'react'
import { useAgents, useDispatchAlert, useDraftAlert } from '#/hooks/use-fieldops'
import { LEVELS, LEVEL_LABEL, type DispatchResult, type Kind, type Level } from '#/lib/api/fieldops'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '#/components/ui/dialog'
import { Button, Field, Loading, Notice, Pill, errorMessage, inputClass, notify } from './ui'

const MAX_CHARS = 320

interface Props {
  regionId: string
  regionName: string
  initial: { kind: Kind; level: Level; alertId?: number | null }
  onClose: () => void
}

export function DispatchModal({ regionId, regionName, initial, onClose }: Props) {
  const [kind, setKind] = useState<Kind>(initial.kind)
  const [level, setLevel] = useState<Level>(initial.level)
  const [message, setMessage] = useState('')                  // the English text: what the agents receive and what is stored
  const [recipeId, setRecipeId] = useState<number | null>(null)
  const [recipeName, setRecipeName] = useState<string | null>(null)
  const [selected, setSelected] = useState<number[]>([])
  const [confirming, setConfirming] = useState(false)
  const [result, setResult] = useState<DispatchResult | null>(null)

  const agents = useAgents({ region_id: regionId, active: true })
  const draft = useDraftAlert()
  const dispatch = useDispatchAlert()

  const regenerate = () =>
    draft.mutate(
      { region_id: regionId, kind, level, include_recipe: kind === 'nutrition' },
      {
        onSuccess: (data) => {
          setMessage(data.message)
          setRecipeId(data.recipe?.id ?? null)
          setRecipeName(data.recipe?.name ?? null)
        },
        onError: (e) => notify.error(errorMessage(e)),
      },
    )

  useEffect(() => {
    regenerate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const list = agents.data?.items ?? []
  useEffect(() => {
    if (list.length && selected.length === 0) setSelected(list.map((a) => a.id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.length])

  const canSend = useMemo(() => message.trim().length >= 10 && message.length <= MAX_CHARS && selected.length > 0, [message, selected])
  const toggle = (id: number) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))

  const send = () =>
    dispatch.mutate(
      { alert_id: initial.alertId ?? null, region_id: regionId, kind, level, message, agent_ids: selected, recipe_ids: recipeId ? [recipeId] : [] },
      {
        onSuccess: (data) => {
          setResult(data)
          setConfirming(false)
          if (data.failed === 0) notify.success(`SMS sent to ${data.delivered} agent(s)`)
          else notify.error(`${data.failed} message(s) could not be sent`)
        },
        onError: (e) => {
          setConfirming(false)
          notify.error(errorMessage(e))
        },
      },
    )

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>SMS alert for {regionName}</DialogTitle>
          <DialogDescription>Review the message, choose the agents, then send.</DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-4">
            <Notice tone={result.failed === 0 ? 'success' : 'warning'}>
              {result.delivered} of {result.recipients} message(s) accepted by the SMS provider{result.failed ? `, ${result.failed} failed` : ''}.
            </Notice>
            <ul className="hs-divide">
              {result.results.map((r) => (
                <li key={r.agent_id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span style={{ color: 'var(--hs-text)' }}>{r.agent_name} <span style={{ color: 'var(--hs-text-3)' }}>{r.phone}</span></span>
                  {r.status === 'queued' ? <Pill tone="success">Sent</Pill> : <Pill tone="danger">Failed{r.error ? `: ${r.error}` : ''}</Pill>}
                </li>
              ))}
            </ul>
            <div className="flex justify-end"><Button onClick={onClose}>Close</Button></div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Alert type">
                <select className={inputClass} value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
                  <option value="malaria">Malaria</option>
                  <option value="nutrition">Nutrition</option>
                </select>
              </Field>
              <Field label="Level">
                <select className={inputClass} value={level} onChange={(e) => setLevel(e.target.value as Level)}>
                  {LEVELS.map((lv) => <option key={lv} value={lv}>{LEVEL_LABEL[lv]}</option>)}
                </select>
              </Field>
            </div>

            <Field label={`SMS sent to the agents with (${message.length}/${MAX_CHARS} characters)`} hint={recipeName ? `Recipe attached and saved in the recipe history: ${recipeName}` : 'Plain text without accents to keep the SMS short.'}>
              {draft.isPending ? <Loading label="Preparing the message" rows={2} /> : (
                <textarea className={inputClass} rows={5} maxLength={MAX_CHARS} value={message} onChange={(e) => setMessage(e.target.value)} />
              )}
            </Field>
            <Button variant="ghost" size="sm" onClick={regenerate} loading={draft.isPending}>Regenerate the message</Button>

            <fieldset>
              <legend className="hs-label">Recipients in {regionName}</legend>
              {agents.isLoading && <Loading rows={2} />}
              {!agents.isLoading && list.length === 0 && (
                <Notice tone="warning">No active agent is assigned to this region. Add agents in the Agents tab first.</Notice>
              )}
              <ul className="space-y-1">
                {list.map((a) => (
                  <li key={a.id}>
                    <label className="flex min-h-[2.75rem] cursor-pointer items-center gap-3 rounded-lg px-2 text-sm hover:bg-[var(--hs-surface-2)]" style={{ color: 'var(--hs-text)' }}>
                      <input type="checkbox" className="h-4 w-4" checked={selected.includes(a.id)} onChange={() => toggle(a.id)} />
                      {a.full_name} <span style={{ color: 'var(--hs-text-3)' }}>{a.phone}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>

            {confirming && (
              <Notice tone="warning">
                You are about to send this SMS to {selected.length} agent(s). Messages cannot be recalled once sent.
              </Notice>
            )}
            {dispatch.isError && <Notice tone="danger">{errorMessage(dispatch.error)}</Notice>}

            <div className="flex justify-end gap-2">
              {confirming ? (
                <>
                  <Button variant="secondary" onClick={() => setConfirming(false)}>Back</Button>
                  <Button onClick={send} loading={dispatch.isPending}>Confirm and send</Button>
                </>
              ) : (
                <>
                  <Button variant="secondary" onClick={onClose}>Cancel</Button>
                  <Button onClick={() => setConfirming(true)} disabled={!canSend}>Review and send</Button>
                </>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
