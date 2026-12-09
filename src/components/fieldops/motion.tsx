/**
 * src/components/fieldops/motion.tsx
 * Light animations (Framer Motion). Everything respects prefers-reduced-motion, and nothing is hidden on the
 * server render: the first page load shows the content immediately, only later navigations animate in.
 */
import { useEffect, useState, type ReactNode } from 'react'
import { animate, motion, useReducedMotion } from 'framer-motion'

let hydrated = false
/** Call once from the shell after the first client render. Before that, components render without entrance animation. */
export function markHydrated() {
  hydrated = true
}
export const isHydrated = () => hydrated

const EASE = [0.22, 1, 0.36, 1] as const

/** Fade and rise on mount. `delay` staggers cards of the same row. */
export function Reveal({ children, delay = 0, y = 10, className }: { children: ReactNode; delay?: number; y?: number; className?: string }) {
  const reduce = useReducedMotion()
  if (reduce) return <div className={className}>{children}</div>
  return (
    <motion.div
      className={className}
      initial={hydrated ? { opacity: 0, y } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  )
}

/** Counts up to the value. Non numeric values are shown as they are. */
export function AnimatedNumber({ value, format = (n: number) => String(Math.round(n)) }: { value: number | string; format?: (n: number) => string }) {
  const reduce = useReducedMotion()
  const target = typeof value === 'number' && Number.isFinite(value) ? value : null
  const [shown, setShown] = useState<number | null>(target)

  useEffect(() => {
    if (target === null) return
    if (reduce || !hydrated) {
      setShown(target)
      return
    }
    const controls = animate(shown ?? 0, target, { duration: 0.8, ease: EASE, onUpdate: (v) => setShown(v) })
    return () => controls.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, reduce])

  if (target === null) return <>{value}</>
  return <>{format(shown ?? target)}</>
}
