/**
 * src/components/fieldops/AgentAccountForm.tsx
 * Creates a field-agent account. The agent is ALWAYS attached to a region: fixed when the form is opened from a region,
 * chosen (and required) when it is opened from the Users page. He is then listed in that region and receives its alerts.
 */
import { useState } from 'react'
import { useCreateAgentAccount } from '#/hooks/use-fieldops'
import { Button, Field, Notice, errorMessage, inputClass, notify } from './ui'
import { regionLabel, regionOptions } from './regions'

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export function AgentAccountForm({ regionId, onDone }: { regionId?: string; onDone: () => void }) {
  const [v, setV] = useState({ full_name: '', phone: '', username: '', email: '', password: '' })
  const [region, setRegion] = useState(regionId ?? '')
  const create = useCreateAgentAccount()
  const set = (key: keyof typeof v) => (e: { target: { value: string } }) => setV((cur) => ({ ...cur, [key]: e.target.value }))
  const valid =
    v.full_name.trim().length >= 2 && v.phone.replace(/\D/g, '').length >= 9 && /^[A-Za-z0-9_.-]{3,50}$/.test(v.username) && EMAIL.test(v.email) && v.password.length >= 8 && region !== ''
  const submit = () =>
    create.mutate({ ...v, full_name: v.full_name.trim(), region_id: region }, { onSuccess: (r) => { notify.success(`Agent account created in ${regionLabel(r.region_id)}`); onDone() } })

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Field label="Full name"><input className={inputClass} value={v.full_name} onChange={set('full_name')} autoComplete="off" /></Field>
        <Field label="Mobile number" hint="Receives the SMS alerts. Example: 034 12 345 67"><input className={inputClass} value={v.phone} onChange={set('phone')} inputMode="tel" /></Field>
        <Field label="Region" hint={regionId ? 'The agent is attached to this region' : 'Required: the agent is attached to this region'}>
          {regionId ? (
            <input className={inputClass} value={regionLabel(regionId)} disabled readOnly />
          ) : (
            <select className={inputClass} value={region} onChange={(e) => setRegion(e.target.value)}>
              <option value="">Select a region</option>
              {regionOptions().map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          )}
        </Field>
        <Field label="Username" hint="Letters, digits, dot, dash or underscore"><input className={inputClass} value={v.username} onChange={set('username')} autoComplete="off" /></Field>
        <Field label="Email"><input className={inputClass} type="email" value={v.email} onChange={set('email')} autoComplete="off" /></Field>
        <Field label="Password" hint="At least 8 characters"><input className={inputClass} type="password" value={v.password} onChange={set('password')} autoComplete="new-password" /></Field>
      </div>
      <Notice tone="info">The account is created approved and active. The agent signs in with the username and password above, is listed in the Agents tab of the chosen region and receives the alerts of that region.</Notice>
      {create.isError && <Notice tone="danger">{errorMessage(create.error)}</Notice>}
      <div className="flex gap-2">
        <Button onClick={submit} loading={create.isPending} disabled={!valid}>Create the agent account</Button>
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
      </div>
    </div>
  )
}
