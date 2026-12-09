/**
 * src/components/fieldops/RecipeSendModal.tsx
 * Send a recipe by SMS to the agents of its region. The text is prepared by the server (one SMS-sized
 * version of the recipe), can be edited, and is sent only after an explicit confirmation.
 */
import { useEffect, useState } from 'react'
import { useDispatchRecipe, useRecipeDraft } from '#/hooks/use-fieldops'
import type { DispatchResult } from '#/lib/api/fieldops'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '#/components/ui/dialog'
import { Button, Field, Loading, Notice, Pill, errorMessage, inputClass, notify } from './ui'

const MAX_CHARS = 320
const segmentsOf = (n: number) => (n === 0 ? 0 : n <= 160 ? 1 : Math.ceil(n / 153))

export function RecipeSendModal({ recipeId, onClose }: { recipeId: number; onClose: () => void }) {
  const draft = useRecipeDraft(recipeId)
  const send = useDispatchRecipe()
  const [message, setMessage] = useState('')
  const [selected, setSelected] = useState<number[]>([])
  const [ready, setReady] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [result, setResult] = useState<DispatchResult | null>(null)
  const d = draft.data

  // The server text is copied once: later edits by the coordinator are never overwritten.
  useEffect(() => {
    if (d && !ready) {
      setMessage(d.message)
      setSelected(d.agents.map((a) => a.id))
      setReady(true)
    }
  }, [d, ready])

  const agents = d?.agents ?? []
  const segments = segmentsOf(message.length)
  const canSend = message.trim().length >= 10 && message.length <= MAX_CHARS && selected.length > 0
  const toggle = (id: number) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]))
  const allSelected = agents.length > 0 && selected.length === agents.length

  const regenerate = () => draft.refetch().then((r) => { if (r.data) setMessage(r.data.message) })

  const submit = () =>
    send.mutate(
      { recipe_id: recipeId, message, agent_ids: selected },
      {
        onSuccess: (data) => {
          setResult(data)
          setConfirming(false)
          if (data.failed === 0) notify.success(`Recipe sent to ${data.delivered} agent(s)`)
          else notify.error(`${data.failed} message(s) could not be sent`)
        },
        onError: (e) => { setConfirming(false); notify.error(errorMessage(e)) },
      },
    )

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Send this recipe to field agents</DialogTitle>
          <DialogDescription>
            {d ? `${d.recipe_name}. Recipients: the active agents of ${d.region_name}.` : 'Preparing the message.'}
          </DialogDescription>
        </DialogHeader>

        {draft.isError && <Notice tone="danger">{errorMessage(draft.error)}</Notice>}
        {draft.isLoading && <Loading label="Preparing the message" rows={4} />}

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
        ) : d && (
          <div className="space-y-4">
            <Field
              label={`SMS sent to the agents with (${message.length}/${MAX_CHARS} characters, ${segments} SMS per agent)`}
              hint="Plain text without accents. The SMS holds a short version: agents with an account read the full recipe in their portal."
            >
              <textarea className={inputClass} rows={6} maxLength={MAX_CHARS} value={message} onChange={(e) => setMessage(e.target.value)} />
            </Field>
            {segments > 2 && <Notice tone="warning">This message needs {segments} SMS segments for each agent. Shorten it to stay within two.</Notice>}
            <Button variant="ghost" size="sm" onClick={regenerate} loading={draft.isFetching}>Restore the suggested message</Button>

            <fieldset>
              <legend className="hs-label flex w-full items-center justify-between">
                <span>Recipients in {d.region_name}</span>
                {agents.length > 0 && (
                  <button type="button" className="text-xs font-semibold" style={{ color: 'var(--hs-accent)' }} onClick={() => setSelected(allSelected ? [] : agents.map((a) => a.id))}>
                    {allSelected ? 'Select none' : 'Select all'}
                  </button>
                )}
              </legend>
              {agents.length === 0 && <Notice tone="warning">No active agent is assigned to this region. Add agents in the Agents tab of the region first.</Notice>}
              <ul className="space-y-1">
                {agents.map((a) => (
                  <li key={a.id}>
                    <label className="flex min-h-[2.75rem] cursor-pointer items-center gap-3 rounded-xl px-2 text-sm hover:bg-[var(--hs-surface-2)]" style={{ color: 'var(--hs-text)' }}>
                      <input type="checkbox" className="h-4 w-4" checked={selected.includes(a.id)} onChange={() => toggle(a.id)} />
                      {a.full_name} <span style={{ color: 'var(--hs-text-3)' }}>{a.phone}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>

            {confirming && <Notice tone="warning">You are about to send this SMS to {selected.length} agent(s). Messages cannot be recalled once sent.</Notice>}
            {send.isError && <Notice tone="danger">{errorMessage(send.error)}</Notice>}

            <div className="flex justify-end gap-2">
              {confirming ? (
                <>
                  <Button variant="secondary" onClick={() => setConfirming(false)}>Back</Button>
                  <Button onClick={submit} loading={send.isPending}>Confirm and send</Button>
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
