import { createFileRoute } from '@tanstack/react-router'
import { RefreshCw } from 'lucide-react'
import { useModels, usePredictionStatus, useRetrain, useRunPredictions } from '#/hooks/use-fieldops'
import { Button, Loading, Notice, PageHeader, Panel, Pill, errorMessage, fmtDateTime, useIsAdmin } from '#/components/fieldops/ui'

export const Route = createFileRoute('/admin/_admin/models/')({ component: ModelsPage })

const METRIC_LABELS: Record<string, string> = { accuracy: 'Accuracy', auc_roc: 'AUC-ROC', f1_score: 'F1 score', precision: 'Precision', recall: 'Recall', mae_gam: 'MAE (GAM, points)', rmse_gam: 'RMSE (GAM, points)', n_train: 'Training rows', n_test: 'Test rows', n_features: 'Features' }

// row counts and the number of variables are whole numbers: 10,296, not 10296.000
const COUNTS = new Set(['n_train', 'n_test', 'n_features'])

function ModelsPage() {
  const admin = useIsAdmin()
  const models = useModels()
  const retrain = useRetrain()
  const run = useRunPredictions()
  const status = usePredictionStatus()
  const running = status.data?.run?.status === 'running'
  const busy = models.data?.jobs.some((j) => j.status === 'running') ?? false

  return (
    <div className="space-y-6 pb-10">
      <PageHeader title="ML Models" subtitle="Loaded models, training data provenance, retraining and prediction runs" />
      {models.isLoading && <Loading />}
      {models.isError && <Notice tone="danger">{errorMessage(models.error)}</Notice>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {models.data?.models.map((m) => (
          <Panel key={m.name} title={m.label} actions={<Pill tone={m.loaded ? 'success' : 'danger'}>{m.loaded ? 'Loaded' : 'Not loaded'}</Pill>}>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <dt style={{ color: 'var(--texte-gray)' }}>Version</dt><dd style={{ color: 'var(--texte-extra-black)' }}>{m.version ?? '-'}</dd>
              <dt style={{ color: 'var(--texte-gray)' }}>Features</dt><dd style={{ color: 'var(--texte-extra-black)' }}>{m.feature_count}</dd>
              {m.regions_covered !== null && (<><dt style={{ color: 'var(--texte-gray)' }}>Regions covered</dt><dd style={{ color: 'var(--texte-extra-black)' }}>{m.regions_covered}</dd></>)}
              {m.trained_at && (<><dt style={{ color: 'var(--texte-gray)' }}>Trained</dt><dd style={{ color: 'var(--texte-extra-black)' }}>{fmtDateTime(m.trained_at)}</dd></>)}
            </dl>
            <p className="mb-1 mt-4 text-xs font-semibold" style={{ color: 'var(--texte-extra-black)' }}>Evaluation on the training distribution</p>
            <ul className="grid grid-cols-2 gap-1 text-xs" style={{ color: 'var(--texte-gray)' }}>
              {Object.entries(m.metrics).filter(([k, v]) => typeof v === 'number' && k in METRIC_LABELS).map(([k, v]) => <li key={k}>{METRIC_LABELS[k]}: <strong style={{ color: 'var(--texte-extra-black)' }}>{COUNTS.has(k) ? Math.round(Number(v)).toLocaleString('en-US') : Number(v).toFixed(3)}</strong></li>)}
            </ul>
            {/* <p className="mt-2 text-[11px]" style={{ color: 'var(--texte-gray)' }}>These figures measure agreement with synthetic data, not predictive skill on real cases.</p> */}
            {admin && <div className="mt-4"><Button variant="secondary" loading={retrain.isPending || busy} onClick={() => retrain.mutate(m.name)}><RefreshCw size={14} /> Retrain model</Button></div>}
          </Panel>
        ))}
      </div>
      {retrain.isError && <Notice tone="danger">{errorMessage(retrain.error)}</Notice>}

      <Panel title="Prediction run" actions={admin ? <Button onClick={() => run.mutate()} loading={run.isPending || running}>Run predictions for all regions</Button> : undefined}>
        {status.data?.run ? (
          <p className="text-sm" style={{ color: 'var(--texte-extra-black)' }}>
            Run #{status.data.run.id} ({status.data.run.status}): {status.data.run.regions_done} of {status.data.run.regions_total} regions, {status.data.run.regions_failed} failed. Started {fmtDateTime(status.data.run.started_at)}{status.data.run.finished_at ? `, finished ${fmtDateTime(status.data.run.finished_at)}` : ''}.
          </p>
        ) : <p className="text-sm" style={{ color: 'var(--texte-gray)' }}>No prediction run yet.</p>}
      </Panel>

      {models.data && models.data.jobs.length > 0 && (
        <Panel title="Retraining jobs">
          <ul className="space-y-3">
            {models.data.jobs.map((j) => (
              <li key={j.id} className="rounded-lg border p-3 text-xs" style={{ borderColor: 'var(--stroke-dark)' }}>
                <div className="flex items-center justify-between"><span style={{ color: 'var(--texte-extra-black)' }}>#{j.id} {j.model_name} - {fmtDateTime(j.started_at)} by {j.started_by ?? 'system'}</span><Pill tone={j.status === 'done' ? 'success' : j.status === 'running' ? 'info' : 'danger'}>{j.status}</Pill></div>
                {j.log_tail && <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap" style={{ color: 'var(--texte-gray)' }}>{j.log_tail}</pre>}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}
