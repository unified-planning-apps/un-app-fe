import { useFieldReport } from '#/hooks/use-fieldops'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '#/components/ui/dialog'
import { Loading, Notice, errorMessage } from '../ui'
import { ReportDetailView } from './ReportDetail'

/** Modal with the full content of one report. `mine` reads it through the field-agent endpoint. */
export function ReportDialog({ id, onClose, mine = false }: { id: number | null; onClose: () => void; mine?: boolean }) {
  const report = useFieldReport(id, mine)
  return (
    <Dialog open={id !== null} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader><DialogTitle>Field report</DialogTitle><DialogDescription>Full content of the report and the result of the automatic checks.</DialogDescription></DialogHeader>
        {report.isLoading && <Loading />}
        {report.isError && <Notice tone="danger">{errorMessage(report.error)}</Notice>}
        {report.data && <ReportDetailView report={report.data} />}
      </DialogContent>
    </Dialog>
  )
}
