import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useAgentApproval, useAgents, useSaveAgent } from '#/hooks/use-fieldops'
import type { Agent } from '#/lib/api/fieldops'
import { AgentAccountForm } from '#/components/fieldops/AgentAccountForm'
import { Button, ConfirmDialog, EmptyState, Field, Loading, Notice, Panel, Pill, Table, errorMessage, fmtDateTime, inputClass, notify, useCanWrite, useDebounced, useIsAdmin } from '#/components/fieldops/ui'

export const Route = createFileRoute('/admin/_admin/regions/$id/insight/agents')({ component: AgentsTab })

const ROLES = ['community health worker', 'nurse', 'supervisor', 'district coordinator']

function AgentForm({ regionId, agent, onDone }: { regionId: string; agent?: Agent; onDone: () => void }) {
  const [fullName, setFullName] = useState(agent?.full_name ?? '')
  const [phone, setPhone] = useState(agent?.phone ?? '')
  const [role, setRole] = useState(agent?.role ?? ROLES[0])
  const [email, setEmail] = useState(agent?.email ?? '')
  const save = useSaveAgent()
  const submit = () =>
    save.mutate({ id: agent?.id, body: { full_name: fullName.trim(), phone, role, email: email.trim() || null, region_id: regionId } }, { onSuccess: () => { notify.success(agent ? 'Agent updated' : 'Agent added'); onDone() } })
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <Field label="Full name"><input className={inputClass} value={fullName} onChange={(e) => setFullName(e.target.value)} /></Field>
        <Field label="Mobile number" hint="Example: 034 12 345 67"><input className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        <Field label="Role"><select className={inputClass} value={role} onChange={(e) => setRole(e.target.value)}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></Field>
        <Field label="Email (optional)"><input className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      </div>
      {save.isError && <Notice tone="danger">{errorMessage(save.error)}</Notice>}
      <div className="flex gap-2">
        <Button onClick={submit} loading={save.isPending} disabled={fullName.trim().length < 2 || phone.length < 9}>{agent ? 'Save changes' : 'Add agent'}</Button>
        <Button variant="secondary" onClick={onDone}>Cancel</Button>
      </div>
    </div>
  )
}

function AgentsTab() {
  const regionId = Route.useParams().id
  const admin = useIsAdmin()
  const canWrite = useCanWrite()
  const [q, setQ] = useState('')
  const dq = useDebounced(q)
  const [adding, setAdding] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [editing, setEditing] = useState<number | null>(null)
  const [confirm, setConfirm] = useState<Agent | null>(null)
  const agents = useAgents({ region_id: regionId, q: dq || undefined })
  const toggle = useSaveAgent()
  const requests = useAgents({ region_id: regionId, approval: 'pending' })
  const decide = useAgentApproval()
  const pending = requests.data?.items ?? []
  const items = agents.data?.items ?? []
  const active = items.filter((a) => a.active).length

  return (
    <div className="space-y-6 pb-10">
      <div className="grid grid-cols-3 gap-4">
        {[['Active agents', active], ['Reports received', items.reduce((n, a) => n + a.reports_total, 0)], ['Alerts delivered', items.reduce((n, a) => n + a.alerts_received, 0)]].map(([label, value]) => (
          <div key={String(label)} className="rounded-2xl border p-5" style={{ backgroundColor: 'var(--background-white-color)', borderColor: 'var(--stroke-dark)' }}>
            <p className="text-xs" style={{ color: 'var(--texte-gray)' }}>{label}</p>
            <p className="mt-1 text-3xl font-bold" style={{ color: 'var(--texte-extra-black)' }}>{value}</p>
          </div>
        ))}
      </div>

      {canWrite && pending.length > 0 && (
        <Panel title={`Access requests (${pending.length})`} description="People who registered themselves as field agents. Approve a request to let the person sign in, send reports and receive alerts.">
          <Table columns={['Name', 'Phone', 'Facility', 'Email', 'Requested', '']} minWidth={760}>
            {pending.map((a) => (
              <tr key={a.id}>
                <td className="hs-strong">{a.full_name}</td>
                <td>{a.phone}</td>
                <td>{a.facility ?? '-'}</td>
                <td>{a.email ?? '-'}</td>
                <td>{fmtDateTime(a.created_at)}</td>
                <td>
                  <div className="flex gap-2">
                    <Button loading={decide.isPending} onClick={() => decide.mutate({ id: a.id, decision: 'approve' }, { onSuccess: () => notify.success('Access approved'), onError: (e) => notify.error(errorMessage(e)) })}>Approve</Button>
                    <Button variant="secondary" loading={decide.isPending} onClick={() => decide.mutate({ id: a.id, decision: 'reject' }, { onSuccess: () => notify.success('Request rejected'), onError: (e) => notify.error(errorMessage(e)) })}>Reject</Button>
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        </Panel>
      )}

      <Panel title="Agents assigned to this region"
        actions={canWrite && !adding && !accountOpen ? <div className="flex flex-wrap gap-2"><Button onClick={() => setAccountOpen(true)}><Plus size={14} /> Create agent account</Button>{admin && <Button variant="secondary" onClick={() => setAdding(true)}><Plus size={14} /> Add SMS contact</Button>}</div> : undefined}>
        {accountOpen && <div className="mb-5 rounded-xl border p-4" style={{ borderColor: 'var(--stroke-dark)' }}><AgentAccountForm regionId={regionId} onDone={() => setAccountOpen(false)} /></div>}
        {adding && <div className="mb-5 rounded-xl border p-4" style={{ borderColor: 'var(--stroke-dark)' }}><AgentForm regionId={regionId} onDone={() => setAdding(false)} /></div>}
        <div className="mb-4 max-w-sm"><input className={inputClass} placeholder="Search by name or phone" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {agents.isLoading && <Loading />}
        {agents.isError && <Notice tone="danger">{errorMessage(agents.error)}</Notice>}
        {agents.data && items.length === 0 && <EmptyState title="No agent in this region" hint={admin ? 'Add the first agent to start sending alerts and receiving reports.' : undefined} />}
        {items.length > 0 && (
          <Table columns={['Agent', 'Phone', 'Role', 'Status', 'Reports (ok / flagged / rejected)', 'Last report', 'Alerts', '']} minWidth={900}>
            {items.map((a) => (
              editing === a.id ? (
                <tr key={a.id}><td colSpan={8} className="px-3 py-3"><AgentForm regionId={regionId} agent={a} onDone={() => setEditing(null)} /></td></tr>
              ) : (
                <tr key={a.id}>
                  <td className="hs-strong">{a.full_name}{a.account_username && <span className="ml-2 text-xs font-normal" style={{ color: 'var(--hs-text-3)' }}>@{a.account_username}</span>}</td>
                  <td>{a.phone}</td>
                  <td>{a.role}</td>
                  <td><div className="flex flex-wrap gap-1"><Pill tone={a.active ? 'success' : 'neutral'}>{a.active ? 'Active' : 'Inactive'}</Pill>{a.status === 'pending' && <Pill tone="warning">Access pending</Pill>}{a.user_id !== null && a.status === 'approved' && <Pill tone="info">Has an account</Pill>}</div></td>
                  <td>{a.reports_accepted} / {a.reports_flagged} / {a.reports_rejected}</td>
                  <td>{fmtDateTime(a.last_report)}</td>
                  <td>{a.alerts_received}</td>
                  <td>
                    {admin && (
                      <div className="flex gap-2">
                        <Button variant="secondary" onClick={() => setEditing(a.id)}>Edit</Button>
                        <Button variant="secondary" loading={toggle.isPending && confirm === null} onClick={() => (a.active ? setConfirm(a) : toggle.mutate({ id: a.id, body: { active: true } }, { onSuccess: () => notify.success('Agent reactivated') }))}>{a.active ? 'Deactivate' : 'Reactivate'}</Button>
                      </div>
                    )}
                  </td>
                </tr>
              )
            ))}
          </Table>
        )}
      </Panel>

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => { if (!open) setConfirm(null) }}
        title="Deactivate this agent?"
        description={`${confirm?.full_name ?? 'This agent'} will no longer receive alerts and their SMS reports will be rejected. You can reactivate the account at any time.`}
        confirmLabel="Deactivate"
        tone="danger"
        loading={toggle.isPending}
        onConfirm={() => confirm && toggle.mutate({ id: confirm.id, body: { active: false } }, { onSuccess: () => { notify.success('Agent deactivated'); setConfirm(null) }, onError: (e) => notify.error(errorMessage(e)) })}
      />
    </div>
  )
}
