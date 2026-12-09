/**
 * src/components/fieldops/charts.tsx
 * Recharts charts in the HealthShield style: smooth lines with a soft area, rounded bars with the highest one
 * highlighted, white tooltips, and a screen-reader data table for every chart.
 */
import { useEffect, useId, useState, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export interface TrendSeries {
  name: string
  color: string
  values: Array<number | null>
}

const defaultFormat = (v: number) => String(Math.round(v * 10) / 10)

/** Recharts measures the DOM: render a placeholder of the same height until the component is mounted. */
function useMounted() {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  return mounted
}

function SrTable({ caption, labels, columns }: { caption: string; labels: string[]; columns: Array<{ name: string; values: Array<number | null>; format: (v: number) => string }> }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr><th scope="col">Period</th>{columns.map((c) => <th scope="col" key={c.name}>{c.name}</th>)}</tr>
      </thead>
      <tbody>
        {labels.map((label, i) => (
          <tr key={`${label}-${i}`}>
            <th scope="row">{label}</th>
            {columns.map((c) => <td key={c.name}>{c.values[i] === null || c.values[i] === undefined ? 'no data' : c.format(c.values[i] as number)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** White tooltip card shared by the charts. */
function Tip({ active, payload, label, format }: { active?: boolean; payload?: Array<{ name?: string; value?: number | null; color?: string; stroke?: string; fill?: string }>; label?: string; format: (v: number) => string }) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div className="hs-tip">
      <p className="hs-tip-title">{label}</p>
      {payload.filter((p) => p.value !== null && p.value !== undefined).map((p, i) => (
        <p className="hs-tip-row" key={`${p.name}-${i}`}>
          <span className="hs-dot" style={{ background: p.stroke && p.stroke !== 'none' ? p.stroke : p.color ?? p.fill }} aria-hidden="true" />
          {p.name}
          <strong>{format(p.value as number)}</strong>
        </p>
      ))}
    </div>
  )
}

const AXIS = { axisLine: false, tickLine: false } as const

/** Width of a value axis: wide enough for its longest label, so that "100%" or "1,250 mm" is never cut. */
const axisWidth = (values: Array<number | null | undefined>, format: (v: number) => string) => {
  const top = Math.max(0, ...values.filter((v): v is number => typeof v === 'number'))
  // The ticks go up to a round number above the highest value (94 becomes 100): measure that one.
  return Math.max(36, format(Math.ceil(top * 1.25)).length * 7 + 14)
}

export function TrendChart({
  labels, series, height = 220, format = defaultFormat, ariaLabel, zeroBased = true, legend = true, area = false,
}: {
  labels: string[]; series: TrendSeries[]; height?: number; format?: (v: number) => string; ariaLabel: string
  zeroBased?: boolean; legend?: boolean; area?: boolean
}) {
  const uid = useId().replace(/:/g, '')
  const mounted = useMounted()
  const reduce = useReducedMotion()
  const data = labels.map((label, i) => {
    const row: Record<string, string | number | null> = { label }
    series.forEach((s) => { row[s.name] = s.values[i] ?? null })
    return row
  })
  const hasData = series.some((s) => s.values.some((v) => v !== null && v !== undefined))
  if (!hasData) return null

  const common = {
    data,
    margin: { top: 8, right: 8, bottom: 0, left: 0 },
  }
  // An array, not a fragment: Recharts (with React 19) only recognises its elements as direct children.
  const axes = [
    <CartesianGrid key="grid" vertical={false} stroke="var(--hs-line)" strokeDasharray="4 4" />,
    <XAxis key="x" dataKey="label" {...AXIS} tickMargin={10} interval="preserveStartEnd" minTickGap={28} />,
    <YAxis key="y" {...AXIS} width={axisWidth(series.flatMap((x) => x.values), format)} tickMargin={4} domain={zeroBased ? [0, 'auto'] : ['auto', 'auto']} tickFormatter={(v: number) => format(v)} allowDecimals={false} />,
    <Tooltip key="tip" cursor={{ stroke: 'var(--hs-line-strong)', strokeDasharray: '4 4' }} content={<Tip format={format} />} />,
  ]
  const dot = (color: string) => ({ r: 5, fill: 'var(--hs-surface)', stroke: color, strokeWidth: 2.5 })

  return (
    <div>
      <div role="img" aria-label={ariaLabel} className="hs-chart" style={{ height }}>
        {mounted && (
          <ResponsiveContainer width="100%" height="100%">
            {area ? (
              <AreaChart {...common}>
                <defs>
                  {series.map((s, i) => (
                    <linearGradient id={`${uid}-g${i}`} x1="0" y1="0" x2="0" y2="1" key={s.name}>
                      <stop offset="0%" style={{ stopColor: s.color, stopOpacity: 0.22 }} />
                      <stop offset="100%" style={{ stopColor: s.color, stopOpacity: 0 }} />
                    </linearGradient>
                  ))}
                </defs>
                {axes}
                {series.map((s, i) => (
                  <Area key={s.name} type="monotone" dataKey={s.name} name={s.name} stroke={s.color} strokeWidth={2.5} fill={`url(#${uid}-g${i})`} dot={false} activeDot={dot(s.color)} isAnimationActive={!reduce} animationDuration={700} />
                ))}
              </AreaChart>
            ) : (
              <LineChart {...common}>
                {axes}
                {series.map((s) => (
                  <Line key={s.name} type="monotone" dataKey={s.name} name={s.name} stroke={s.color} strokeWidth={2.5} dot={false} activeDot={dot(s.color)} isAnimationActive={!reduce} animationDuration={700} />
                ))}
              </LineChart>
            )}
          </ResponsiveContainer>
        )}
      </div>
      {legend && series.length > 1 && (
        <div className="hs-legend mt-3">
          {series.map((s) => <span key={s.name}><span className="hs-dot" style={{ background: s.color }} aria-hidden="true" />{s.name}</span>)}
        </div>
      )}
      <SrTable caption={ariaLabel} labels={labels} columns={series.map((s) => ({ name: s.name, values: s.values, format }))} />
    </div>
  )
}

export function BarSeries({
  labels, values, color = 'var(--hs-accent)', height = 180, format = defaultFormat, ariaLabel, highlight,
}: {
  labels: string[]; values: Array<number | null>; color?: string; height?: number; format?: (v: number) => string; ariaLabel: string
  /** 'max' paints the highest bar in the accent colour and the others in a soft grey. Default: 'max' up to 14 bars. */
  highlight?: 'max' | 'none'
}) {
  const mounted = useMounted()
  const reduce = useReducedMotion()
  const [active, setActive] = useState<number | null>(null)
  const nums = values.filter((v): v is number => v !== null)
  if (nums.length === 0) return null
  const mode = highlight ?? (values.length <= 14 ? 'max' : 'none')
  const top = Math.max(...nums)
  const topIndex = values.findIndex((v) => v === top)
  const data = labels.map((label, i) => ({ label, value: values[i] }))
  const colorOf = (i: number) => (mode === 'none' || i === topIndex || i === active ? color : 'var(--hs-bar-idle)')

  return (
    <div>
      <div role="img" aria-label={ariaLabel} className="hs-chart" style={{ height }}>
        {mounted && (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 22, right: 4, bottom: 0, left: 0 }} onMouseLeave={() => setActive(null)}>
              <CartesianGrid vertical={false} stroke="var(--hs-line)" strokeDasharray="4 4" />
              <XAxis dataKey="label" {...AXIS} tickMargin={10} interval="preserveStartEnd" minTickGap={14} />
              <YAxis {...AXIS} width={axisWidth(values, format)} tickMargin={4} tickFormatter={(v: number) => format(v)} allowDecimals={false} />
              <Tooltip cursor={false} content={<Tip format={format} />} />
              <Bar dataKey="value" name="Value" radius={[8, 8, 8, 8]} maxBarSize={36} isAnimationActive={!reduce} animationDuration={600} onMouseEnter={(_: unknown, i: number) => setActive(i)}>
                {data.map((_, i) => <Cell key={i} fill={colorOf(i)} />)}
                {mode === 'max' && (
                  <LabelList dataKey="value" position="top" content={(p: { x?: number | string; y?: number | string; width?: number | string; index?: number; value?: unknown }) =>
                    p.index === topIndex && typeof p.value === 'number' ? (
                      <text x={Number(p.x) + Number(p.width) / 2} y={Number(p.y) - 8} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--hs-text)" fontFamily="var(--hs-font)">{format(p.value)}</text>
                    ) : null} />
                )}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
      <SrTable caption={ariaLabel} labels={labels} columns={[{ name: 'Value', values, format }]} />
    </div>
  )
}

/** One bar per category, the way "Regions by level" is drawn: categories on the axis, a colour per bar. */
export function CategoryBars({
  items, height = 200, ariaLabel, highlight = true,
}: {
  items: Array<{ label: string; value: number; color: string }>; height?: number; ariaLabel: string; highlight?: boolean
}) {
  const mounted = useMounted()
  const reduce = useReducedMotion()
  const [active, setActive] = useState<number | null>(null)
  const top = Math.max(...items.map((i) => i.value), 0)
  const topIndex = items.findIndex((i) => i.value === top)
  return (
    <div>
      <div role="img" aria-label={ariaLabel} className="hs-chart" style={{ height }}>
        {mounted && (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={items} margin={{ top: 24, right: 4, bottom: 0, left: 4 }} onMouseLeave={() => setActive(null)}>
              <XAxis dataKey="label" {...AXIS} tickMargin={10} />
              <YAxis hide domain={[0, Math.max(top, 1)]} />
              <Tooltip cursor={false} content={<Tip format={(v) => `${v} region${v === 1 ? '' : 's'}`} />} />
              <Bar dataKey="value" name="Regions" radius={[10, 10, 10, 10]} maxBarSize={44} isAnimationActive={!reduce} animationDuration={600} onMouseEnter={(_: unknown, i: number) => setActive(i)}>
                {items.map((it, i) => <Cell key={it.label} fill={!highlight || i === topIndex || i === active ? it.color : `color-mix(in srgb, ${it.color} 28%, var(--hs-bar-idle))`} />)}
                <LabelList dataKey="value" position="top" content={(p: { x?: number | string; y?: number | string; width?: number | string; value?: unknown }) =>
                  typeof p.value === 'number' ? <text x={Number(p.x) + Number(p.width) / 2} y={Number(p.y) - 8} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--hs-text)" fontFamily="var(--hs-font)">{p.value}</text> : null} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
      <SrTable caption={ariaLabel} labels={items.map((i) => i.label)} columns={[{ name: 'Regions', values: items.map((i) => i.value), format: (v) => String(v) }]} />
    </div>
  )
}

/** Half-circle gauge made of ticks, with the value in the middle. */
export function GaugeTicks({
  value, color = 'var(--hs-accent)', label, ariaLabel, children,
}: { value: number; color?: string; label: string; ariaLabel: string; children?: ReactNode }) {
  const reduce = useReducedMotion()
  const ticks = 44
  const pct = Math.max(0, Math.min(100, value))
  const filled = Math.round((pct / 100) * ticks)
  const cx = 110, cy = 104, outer = 96, inner = 74
  return (
    <div className="flex flex-col items-center" role="img" aria-label={ariaLabel}>
      <svg viewBox="0 0 220 124" className="w-full max-w-[260px]" aria-hidden="true">
        {Array.from({ length: ticks }, (_, i) => {
          const a = Math.PI - (i / (ticks - 1)) * Math.PI
          const x1 = cx + Math.cos(a) * inner, y1 = cy - Math.sin(a) * inner
          const x2 = cx + Math.cos(a) * outer, y2 = cy - Math.sin(a) * outer
          const on = i < filled
          return (
            <motion.line
              key={i} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={4} strokeLinecap="round"
              stroke={on ? color : 'var(--hs-bar-idle)'}
              initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }}
              transition={{ delay: reduce ? 0 : i * 0.012, duration: 0.2 }}
            />
          )
        })}
        <text x={cx} y={cy - 6} textAnchor="middle" fontSize="34" fontWeight="800" fill="var(--hs-text)" className="hs-gauge-text">{Math.round(pct)}%</text>
      </svg>
      <p className="-mt-1 text-center text-xs" style={{ color: 'var(--hs-text-3)' }}>{label}</p>
      {children && <div className="mt-3">{children}</div>}
    </div>
  )
}

export function RankedBars({ items, emptyLabel = 'No data' }: { items: Array<{ label: string; value: number; color: string; suffix?: string }>; emptyLabel?: string }) {
  const max = Math.max(1, ...items.map((i) => i.value))
  if (items.length === 0) return <p className="text-sm" style={{ color: 'var(--hs-text-3)' }}>{emptyLabel}</p>
  return (
    <ul className="space-y-3.5">
      {items.map((i) => (
        <li key={i.label}>
          <div className="mb-1.5 flex items-center justify-between text-sm">
            <span className="font-semibold" style={{ color: 'var(--hs-text)' }}>{i.label}</span>
            <span style={{ color: 'var(--hs-text-2)' }}>{i.value}{i.suffix ?? ''}</span>
          </div>
          <div className="hs-bar" role="presentation"><i style={{ width: `${(i.value / max) * 100}%`, background: i.color }} /></div>
        </li>
      ))}
    </ul>
  )
}
