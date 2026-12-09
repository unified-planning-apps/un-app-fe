/**
 * src/components/fieldops/ui.tsx
 * Presentation primitives shared by the field operations pages and the redesigned
 * admin pages. Styling lives in src/styles/hs-design.css (classes prefixed hs-).
 */
import { useEffect, useState } from 'react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2, Info, Minus, Search, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { AnimatedNumber } from './motion'
import { LEVELS, LEVEL_LABEL, type Level } from '#/lib/api/fieldops'
import { useAuthStore } from '#/stores/auth-store'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '#/components/ui/dialog'

/* Hooks ---------------------------------------------------------------- */
export function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

/* Roles ---------------------------------------------------------------- */
export function useRole(): string {
  return String(useAuthStore((s) => s.user?.role) ?? 'viewer').toLowerCase()
}
export const useIsAdmin = () => useRole() === 'admin'
export const useCanWrite = () => ['admin', 'national', 'regional'].includes(useRole())

/* Feedback ------------------------------------------------------------- */
export const notify = {
  success: (message: string) => toast.success(message),
  error: (message: string) => toast.error(message),
  info: (message: string) => toast(message),
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unexpected error'
}

/* Layout --------------------------------------------------------------- */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Panel({
  title, description, icon, actions, children, className = '', flush = false, fill = false,
}: {
  title?: string; description?: string; icon?: ReactNode; actions?: ReactNode
  children: ReactNode; className?: string; flush?: boolean; fill?: boolean
}) {
  return (
    <section className={`hs-card overflow-hidden ${fill ? 'flex h-full flex-col' : ''} ${className}`}>
      {title && (
        <header className={`hs-card-header flex flex-wrap items-center justify-between gap-2 px-5 pt-5 ${flush ? 'pb-3' : 'pb-0'}`}>
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-[15px] font-bold" style={{ color: 'var(--hs-text)' }}>
              {icon}
              {title}
            </h2>
            {description && <p className="mt-0.5 text-xs" style={{ color: 'var(--hs-text-3)' }}>{description}</p>}
          </div>
          {actions}
        </header>
      )}
      <div className={`${flush ? '' : title ? 'px-5 pb-5 pt-4' : 'p-5'} ${fill ? 'min-h-0 flex-1' : ''}`}>{children}</div>
    </section>
  )
}

export function StatCard({
  icon, label, value, delta, goodWhen = 'down', hint, tone, to,
}: {
  icon: ReactNode; label: string; value: ReactNode
  delta?: number | null; goodWhen?: 'up' | 'down'; hint?: string
  tone?: 'danger' | 'warning' | 'success'; to?: string
}) {
  let chip: ReactNode = null
  if (delta !== undefined && delta !== null) {
    const good = delta === 0 ? null : goodWhen === 'down' ? delta < 0 : delta > 0
    const Icon = delta === 0 ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight
    chip = (
      <span className="hs-chip" data-tone={good === null ? 'flat' : good ? 'good' : 'bad'}>
        <Icon size={12} aria-hidden="true" />
        {delta === 0 ? 'No change' : `${delta > 0 ? '+' : ''}${delta}`}
      </span>
    )
  }
  const body = (
    <div className="hs-card hs-kpi h-full" data-hover={to ? 'true' : undefined}>
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-semibold" style={{ color: 'var(--hs-text)' }}>{label}</span>
        <span className="hs-icon-tile" data-tone={tone}>{icon}</span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        <span className="hs-kpi-value">{typeof value === 'number' ? <AnimatedNumber value={value} /> : value}</span>
        {chip}
      </div>
      {hint && <p className="mt-3 text-xs" style={{ color: 'var(--hs-text-3)' }}>{hint}</p>}
    </div>
  )
  return to ? <Link to={to as never} className="block h-full rounded-[var(--hs-radius)]">{body}</Link> : body
}

export function PageBar({ icon, parent, current, actions }: { icon: ReactNode; parent: string; current: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div className="hs-pagebar-crumb">
        <span className="hs-icon-tile !h-11 !w-11" aria-hidden="true">{icon}</span>
        <div className="min-w-0">
          <p className="text-xs font-medium" style={{ color: 'var(--hs-text-3)' }}>{parent}</p>
          <h1 className="page-title m-0">{current}</h1>
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function KpiCard({
  title, value, delta, goodWhen = 'down', icon, hintIcon, hint, to,
}: {
  title: string; value: ReactNode; delta?: number | null; goodWhen?: 'up' | 'down'
  icon?: ReactNode; hintIcon?: ReactNode; hint?: string; to?: string
}) {
  let chip: ReactNode = null
  if (delta !== undefined && delta !== null) {
    const good = delta === 0 ? null : goodWhen === 'down' ? delta < 0 : delta > 0
    const Icon = delta === 0 ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight
    chip = (
      <span className="hs-chip" data-tone={good === null ? 'flat' : good ? 'good' : 'bad'}>
        <Icon size={12} aria-hidden="true" />
        {delta > 0 ? `+${delta}` : delta}
      </span>
    )
  }
  const body = (
    <div className="hs-card hs-kpi h-full" data-hover={to ? 'true' : undefined}>
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-semibold" style={{ color: 'var(--hs-text)' }}>{title}</span>
        {icon ? <span style={{ color: 'var(--hs-accent)' }} aria-hidden="true">{icon}</span> : to ? <ArrowUpRight size={16} style={{ color: 'var(--hs-text-3)' }} aria-hidden="true" /> : null}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <span className="hs-kpi-value">{typeof value === 'number' ? <AnimatedNumber value={value} /> : value}</span>
        {chip}
      </div>
      {hint && (
        <p className="mt-3 flex items-center gap-1.5 text-xs" style={{ color: 'var(--hs-text-3)' }}>
          {hintIcon}
          {hint}
        </p>
      )}
    </div>
  )
  return to ? <Link to={to as never} className="block h-full rounded-[var(--hs-radius)]">{body}</Link> : body
}

export function Legend({ items }: { items: Array<{ label: string; color: string }> }) {
  return (
    <span className="hs-legend">
      {items.map((i) => <span key={i.label}><span className="hs-dot" style={{ background: i.color }} aria-hidden="true" />{i.label}</span>)}
    </span>
  )
}

/* Badges --------------------------------------------------------------- */
/** Risk level as a soft pill: a glowing dot and the label. The words carry the meaning, the colour only reinforces it. */
export function LevelBadge({ level, onDark = false }: { level?: string | null; onDark?: boolean }) {
  const known = level === 'VERT' || level === 'JAUNE' || level === 'ORANGE' || level === 'ROUGE'
  return (
    <span className="hs-level" data-level={known ? level : 'NONE'} data-on={onDark ? 'dark' : undefined}>
      <span className="hs-level-dot" aria-hidden="true" />
      {known ? LEVEL_LABEL[level as Level] : 'Not computed'}
    </span>
  )
}

/**
 * The four risk levels as a scale. The active level is filled and named; `marker` (0 to 1) places a pointer on the
 * scale for a continuous value, and `ticks` write the thresholds under the boundaries between two levels.
 */
export function RiskScale({ level, marker, ticks }: { level?: string | null; marker?: number | null; ticks?: string[] }) {
  return (
    <div>
      <div className="hs-scale" role="img" aria-label={level ? `Risk level: ${LEVEL_LABEL[level as Level] ?? level}` : 'No risk level'}>
        {LEVELS.map((lv) => (
          <span key={lv} className="hs-scale-seg" data-active={lv === level} style={{ ['--c' as string]: `var(--lv-${lv})` }} />
        ))}
        {marker !== null && marker !== undefined && <span className="hs-scale-marker" style={{ left: `${Math.max(0, Math.min(1, marker)) * 100}%` }} aria-hidden="true" />}
      </div>
      <div className="hs-scale-labels" aria-hidden="true">
        {LEVELS.map((lv) => (
          <span key={lv} data-active={lv === level} style={{ ['--c-fg' as string]: `var(--lv-${lv}-fg)` }}>{LEVEL_LABEL[lv]}</span>
        ))}
      </div>
      {ticks && ticks.length > 0 && (
        <div className="relative mt-1 h-4" aria-hidden="true">
          {ticks.map((tick, i) => <span key={tick} className="hs-scale-tick" style={{ left: `${((i + 1) / (ticks.length + 1)) * 100}%` }}>{tick}</span>)}
        </div>
      )}
    </div>
  )
}

export type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info'
export function Pill({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className="hs-badge" data-tone={tone}>{children}</span>
}
export function filterTone(status: string): Tone {
  return status === 'accepted' ? 'success' : status === 'flagged' ? 'warning' : 'danger'
}

/* Controls ------------------------------------------------------------- */
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-solid' | 'light'
  size?: 'md' | 'sm'
  loading?: boolean
}
export function Button({ variant = 'primary', size = 'md', loading, disabled, children, className = '', type = 'button', ...rest }: ButtonProps) {
  return (
    <button {...rest} type={type} data-variant={variant} data-size={size} disabled={disabled || loading} aria-busy={loading || undefined} className={`hs-btn ${className}`}>
      {loading && <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />}
      {children}
    </button>
  )
}

export const inputClass = 'hs-input'
export const inputStyle = {} as const

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="hs-label">{label}</span>
      {children}
      {hint && <span className="hs-hint">{hint}</span>}
    </label>
  )
}

export function SearchInput({ value, onChange, placeholder = 'Search', label = 'Search' }: { value: string; onChange: (v: string) => void; placeholder?: string; label?: string }) {
  return (
    <div className="relative">
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--hs-text-3)' }} aria-hidden="true" />
      <input type="search" aria-label={label} className="hs-input !pl-9" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: Array<{ value: T; label: string }>; label: string }) {
  return (
    <div className="hs-segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  )
}

export function ConfirmDialog({
  open, onOpenChange, title, description, confirmLabel = 'Confirm', tone = 'primary', onConfirm, loading,
}: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description: string
  confirmLabel?: string; tone?: 'primary' | 'danger'; onConfirm: () => void; loading?: boolean
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant={tone === 'danger' ? 'danger-solid' : 'primary'} loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/* States --------------------------------------------------------------- */
const NOTICE_ICON = { info: Info, success: CheckCircle2, warning: AlertTriangle, danger: XCircle, neutral: Info } as const
export function Notice({ tone = 'info', children }: { tone?: Tone; children: ReactNode }) {
  const Icon = NOTICE_ICON[tone]
  return (
    <div className="hs-notice" data-tone={tone} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function EmptyState({ title, hint, icon, action }: { title: string; hint?: string; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      {icon && <span className="hs-icon-tile mb-3 !h-11 !w-11" style={{ background: 'var(--hs-surface-2)', color: 'var(--hs-text-3)' }}>{icon}</span>}
      <p className="text-sm font-semibold" style={{ color: 'var(--hs-text)' }}>{title}</p>
      {hint && <p className="mt-1 max-w-sm text-xs leading-relaxed" style={{ color: 'var(--hs-text-3)' }}>{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Loading({ label = 'Loading', rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div role="status" aria-label={label} className="space-y-3 py-2">
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="skeleton" style={{ height: 14, width: `${100 - i * 14}%` }} />)}
      <span className="sr-only">{label}</span>
    </div>
  )
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?'
  return (
    <span aria-hidden="true" className="inline-flex shrink-0 items-center justify-center rounded-full text-xs font-bold" style={{ width: size, height: size, background: 'var(--hs-accent-soft)', color: 'var(--hs-accent)' }}>
      {initials}
    </span>
  )
}

/* Tables --------------------------------------------------------------- */
export function Table({ columns, children, minWidth = 640 }: { columns: string[]; children: ReactNode; minWidth?: number }) {
  return (
    <div className="overflow-x-auto">
      <table className="hs-table" style={{ minWidth }}>
        <thead><tr>{columns.map((c) => <th key={c || 'actions'} scope="col">{c}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}
export const td = ''

/* Formatting ----------------------------------------------------------- */
export const fmtDateTime = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '-')
export const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { dateStyle: 'medium' }) : '-')
export const pct = (v?: number | null) => (v === null || v === undefined ? '-' : `${Math.round(v * 100)}%`)
export function timeAgo(iso?: string | null): string {
  if (!iso) return '-'
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  return `${Math.round(hours / 24)} d ago`
}
