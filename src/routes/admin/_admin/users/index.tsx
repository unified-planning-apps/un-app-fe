import { useMemo, useState } from 'react'
import { createFileRoute, redirect, Link } from '@tanstack/react-router'
import { UserPlus } from 'lucide-react'
import { useUsersList } from '#/hooks/use-auth'
import { useAuthStore } from '#/stores/auth-store'
import { ROLE_LABELS } from '#/shared/constants'
import { getRegionName } from '#/lib/regions'
import { AgentAccountForm } from '#/components/fieldops/AgentAccountForm'
import { Avatar, EmptyState, Loading, PageHeader, Panel, Pill, SearchInput, Segmented, Table, type Tone } from '#/components/fieldops/ui'

export const Route = createFileRoute('/admin/_admin/users/')({
  beforeLoad: () => {
    if (typeof window === 'undefined') return
    if (useAuthStore.getState().user?.role !== 'admin') {
      throw redirect({ to: '/admin/dashboard' })
    }
  },
  component: RouteComponent,
})

const ROLE_TONE: Record<string, Tone> = { admin: 'info', national: 'success', regional: 'warning', viewer: 'neutral' }
type RoleFilter = 'all' | 'admin' | 'national' | 'regional' | 'viewer'

function RouteComponent() {
  const users = useUsersList()
  const [query, setQuery] = useState('')
  const [role, setRole] = useState<RoleFilter>('all')
  const [agentForm, setAgentForm] = useState(false)

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (users.data ?? []).filter(
      (u) => (role === 'all' || u.role === role) && `${u.full_name ?? ''} ${u.username} ${u.email}`.toLowerCase().includes(q),
    )
  }, [users.data, query, role])

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Users"
        subtitle="Accounts with access to the platform"
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" className="hs-btn" data-variant="secondary" onClick={() => setAgentForm(true)}>
              <UserPlus size={16} aria-hidden="true" /> Create field agent
            </button>
            <Link to="/admin/users/create" className="hs-btn" data-variant="primary">
              <UserPlus size={16} aria-hidden="true" /> Create account
            </Link>
          </div>
        }
      />

      {agentForm && (
        <Panel title="New field agent account" description="Choose the region: the agent is attached to it and listed in its Agents tab.">
          <AgentAccountForm onDone={() => setAgentForm(false)} />
        </Panel>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:w-80"><SearchInput value={query} onChange={setQuery} placeholder="Search by name or email" label="Search users" /></div>
        <Segmented<RoleFilter>
          label="Filter by role"
          value={role}
          onChange={setRole}
          options={[{ value: 'all', label: 'All' }, { value: 'admin', label: 'Admin' }, { value: 'national', label: 'National' }, { value: 'regional', label: 'Regional' }, { value: 'viewer', label: 'Read-only' }]}
        />
      </div>

      <Panel title={`${shown.length} account${shown.length === 1 ? '' : 's'}`} flush>
        {users.isLoading && <div className="p-5"><Loading label="Loading accounts" rows={4} /></div>}
        {users.data && shown.length === 0 && <EmptyState title="No account matches" hint="Change the search or the role filter." />}
        {shown.length > 0 && (
          <Table columns={['User', 'Role', 'Region', 'Status']} minWidth={620}>
            {shown.map((u) => (
              <tr key={u.user_id}>
                <td>
                  <div className="flex items-center gap-3">
                    <Avatar name={u.full_name || u.username} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold" style={{ color: 'var(--hs-text)' }}>{u.full_name || u.username}</p>
                      <p className="truncate text-xs" style={{ color: 'var(--hs-text-3)' }}>{u.email}</p>
                    </div>
                  </div>
                </td>
                <td><Pill tone={ROLE_TONE[u.role] ?? 'neutral'}>{ROLE_LABELS[u.role as keyof typeof ROLE_LABELS] ?? u.role}</Pill></td>
                <td>{u.region_id ? getRegionName(u.region_id) : 'All regions'}</td>
                <td><Pill tone={u.is_active ? 'success' : 'neutral'}>{u.is_active ? 'Active' : 'Inactive'}</Pill></td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  )
}
