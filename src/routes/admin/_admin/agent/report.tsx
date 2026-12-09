import { createFileRoute } from '@tanstack/react-router'
import { useAgentProfile, useCreateMyReport } from '#/hooks/use-fieldops'
import { Loading, Notice, PageHeader } from '#/components/fieldops/ui'
import { regionLabel } from '#/components/fieldops/regions'
import { ReportForm } from '#/components/fieldops/report/ReportForm'

export const Route = createFileRoute('/admin/_admin/agent/report')({ component: NewReport })

function NewReport() {
  const { agent, loading } = useAgentProfile()
  const create = useCreateMyReport()
  if (loading) return <Loading rows={4} />
  if (!agent) return <Notice tone="warning">This account is not linked to an approved field agent profile.</Notice>
  return (
    <div className="pb-10">
      <PageHeader title="Submit a report" subtitle={`${regionLabel(agent.region_id)} - the report is checked automatically and reviewed by your coordinator when needed.`} />
      <ReportForm
        regionId={agent.region_id}
        fixedAgentName={agent.full_name}
        defaults={{ district: agent.district, commune: agent.commune, facility: agent.facility }}
        onSubmit={(body) => create.mutateAsync(body)}
      />
    </div>
  )
}
