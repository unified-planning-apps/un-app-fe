/**
 * src/components/fieldops/RiskMap.tsx
 * Leaflet map of Madagascar.
 *  - one small circle per region, coloured by risk level (risk layers) or by value (climate layers);
 *  - the name of every region stays readable: labels are placed around the circles and hidden only
 *    when they would overlap, and every region still appears in the hover card;
 *  - hovering (or tapping) a region opens a card with the key figures and a "View details" button.
 * Leaflet is loaded dynamically so the component is safe for server rendering.
 */
import { useEffect, useRef } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import 'leaflet/dist/leaflet.css'
import { LEVELS, LEVEL_COLOR, LEVEL_LABEL, NO_DATA_COLOR, type MapRegion, type MapScale } from '#/lib/api/fieldops'
import { Button, LevelBadge } from './ui'

interface Props {
  regions: MapRegion[]
  scale?: MapScale
  onSelect?: (region: MapRegion) => void
  height?: number
}

/** Colour ramps of the climate layers, from the lowest to the highest value. */
export const PALETTES: Record<'suit' | 'rain' | 'temp', string[]> = {
  suit: ['#e2e8f0', '#fcd34d', '#f97316', '#b91c1c'],
  rain: ['#e0f2fe', '#7dd3fc', '#0ea5e9', '#0369a1', '#082f49'],
  temp: ['#60a5fa', '#a7f3d0', '#fde047', '#fb923c', '#dc2626'],
}

const hex = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]
export function rampColor(stops: string[], t: number): string {
  const x = Math.max(0, Math.min(1, t)) * (stops.length - 1)
  const i = Math.min(stops.length - 2, Math.floor(x))
  const a = hex(stops[i]), b = hex(stops[i + 1]), k = x - i
  return `rgb(${a.map((v, n) => Math.round(v + (b[n] - v) * k)).join(',')})`
}

/** Colour of one region on the displayed layer. */
export function regionColor(region: MapRegion, scale?: MapScale): string {
  if (!scale || scale.kind === 'risk') return region.color ?? NO_DATA_COLOR
  return region.t === null ? NO_DATA_COLOR : rampColor(PALETTES[scale.kind], region.t)
}

/** Small circles keep the names readable: 5 px for a small region, 9 px for the most populated ones. */
export const radiusFor = (population: number | null): number => (population ? Math.max(5, Math.min(9, 3.5 + Math.sqrt(population) / 330)) : 6)

const fmt = (value: number | null | undefined, unit = '', digits = 0) => (value === null || value === undefined ? '-' : `${value.toFixed(digits)}${unit}`)

function statusLine(region: MapRegion): string | null {
  if (region.level) return null
  if (region.covered === false) return 'No model coverage'
  if (region.insufficient_data) return 'Not enough weekly data'
  return 'Not computed'
}

export function RegionCard({ region, scale, onView }: { region: MapRegion; scale?: MapScale; onView: () => void }) {
  const c = region.climate
  const climateLayer = scale && scale.kind !== 'risk'
  const note = statusLine(region)
  return (
    <div className="space-y-2.5 p-3">
      <p className="text-sm font-bold leading-tight" style={{ color: 'var(--hs-text)' }}>{region.name}</p>
      {climateLayer ? (
        <p className="text-xs" style={{ color: 'var(--hs-text-2)' }}>{scale.label}: <strong>{fmt(region.value, scale.unit, scale.kind === 'suit' ? 0 : 1)}</strong></p>
      ) : region.level ? <LevelBadge level={region.level} /> : <p className="text-xs" style={{ color: 'var(--hs-text-3)' }}>{note}</p>}
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[11px]" style={{ color: 'var(--hs-text-2)' }}>
        {region.malaria_score !== null && <><dt>Malaria score</dt><dd className="font-semibold">{fmt(region.malaria_score * 100, '%')}</dd></>}
        {region.gam_pct !== null && <><dt>Predicted GAM</dt><dd className="font-semibold">{fmt(region.gam_pct, '%', 1)}</dd></>}
        {c && <><dt>Temperature</dt><dd className="font-semibold">{fmt(c.temp_mean_c, ' C', 1)}</dd><dt>Rain, 28 days</dt><dd className="font-semibold">{fmt(c.rain_28d_mm, ' mm')}</dd><dt>Climate suitability</dt><dd className="font-semibold">{fmt(c.suitability, '/100')}</dd></>}
      </dl>
      <Button size="sm" className="w-full" onClick={onView}>View details</Button>
    </div>
  )
}

interface Entry { region: MapRegion; radius: number; marker: any; label: any; width: number; priority: number }

export function RiskMap({ regions, scale, onSelect, height = 520 }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)
  const layerRef = useRef<any>(null)
  const selectRef = useRef(onSelect)
  selectRef.current = onSelect
  const scaleRef = useRef(scale)
  scaleRef.current = scale
  const cleanup = useRef<Array<() => void>>([])
  const fitted = useRef(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      // @ts-ignore leaflet ships its own types when @types/leaflet is installed
      const mod: any = await import('leaflet')
      const L = mod.default ?? mod
      if (cancelled || !container.current) return
      if (!mapRef.current) {
        const map = L.map(container.current, { zoomControl: true, scrollWheelZoom: false, zoomSnap: 0.25, zoomDelta: 0.5 }).setView([-19.0, 46.7], 5.6)
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors', maxZoom: 10 }).addTo(map)
        mapRef.current = map
        layerRef.current = L.layerGroup().addTo(map)
      }
      const map = mapRef.current
      cleanup.current.forEach((fn) => fn())
      cleanup.current = []
      layerRef.current.clearLayers()

      const canvas = document.createElement('canvas').getContext('2d')
      const measure = (text: string) => {
        if (!canvas) return text.length * 6 + 4
        canvas.font = '600 10.5px "Plus Jakarta Sans", system-ui, sans-serif'
        return canvas.measureText(text).width + 4
      }

      // One hover card at a time. It stays open while the pointer is on the circle or on the card itself.
      let closeTimer: number | undefined
      let currentRoot: Root | null = null
      const popup = L.popup({ closeButton: false, autoPan: false, offset: [0, -4], className: 'hs-map-popup', maxWidth: 260 })
      const cancelClose = () => window.clearTimeout(closeTimer)
      const scheduleClose = () => { cancelClose(); closeTimer = window.setTimeout(() => map.closePopup(popup), 260) }
      const open = (region: MapRegion, radius: number) => {
        cancelClose()
        const node = document.createElement('div')
        L.DomEvent.on(node, 'mouseenter', cancelClose)
        L.DomEvent.on(node, 'mouseleave', scheduleClose)
        L.DomEvent.disableClickPropagation(node)
        const previous = currentRoot
        const root = createRoot(node)
        currentRoot = root
        // Rendered before the popup opens, so that Leaflet measures the real card and can place it correctly.
        flushSync(() => root.render(<RegionCard region={region} scale={scaleRef.current} onView={() => selectRef.current?.(region)} />))
        if (previous) window.setTimeout(() => previous.unmount(), 0)
        popup.setLatLng([region.latitude as number, region.longitude as number]).setContent(node).options.offset = [0, -(radius + 2)]
        popup.openOn(map)
        // Not enough room above a region near the top edge: show the card below it instead of cutting it.
        window.requestAnimationFrame(() => {
          const el = popup.getElement() as HTMLElement | undefined
          if (!el) return
          const room = el.getBoundingClientRect().top - map.getContainer().getBoundingClientRect().top
          const below = room < 6
          el.classList.toggle('hs-popup-below', below)
          if (below) {
            popup.options.offset = [0, el.offsetHeight + radius * 2 + 12]
            popup.update()
          }
        })
      }

      const entries: Entry[] = []
      for (const region of regions) {
        if (region.latitude === null || region.longitude === null) continue
        const radius = radiusFor(region.population)
        const marker = L.circleMarker([region.latitude, region.longitude], {
          radius, color: '#0f172a', opacity: 0.75, weight: 1.25, fillColor: regionColor(region, scaleRef.current), fillOpacity: 0.95,
        }).addTo(layerRef.current)
        marker.on('mouseover', () => { marker.setStyle({ weight: 2.5 }); open(region, radius) })
        marker.on('mouseout', () => { marker.setStyle({ weight: 1.25 }); scheduleClose() })
        marker.on('click', () => open(region, radius))
        const label = L.marker([region.latitude, region.longitude], {
          interactive: false, keyboard: false,
          icon: L.divIcon({ className: 'hs-map-label', html: `<span></span>`, iconSize: [0, 0] }),
        }).addTo(layerRef.current)
        label.getElement().querySelector('span').textContent = region.name
        label.getElement().style.setProperty('--r', `${radius}px`)
        // regions at risk keep their name when space is short
        const priority = (region.level ? LEVELS.indexOf(region.level) + 1 : 0) * 1e8 + (region.t ?? 0) * 1e6 + (region.population ?? 0) / 1e3
        entries.push({ region, radius, marker, label, width: measure(region.name), priority })
      }

      /** Place every label on the first side where it overlaps neither another label nor a circle. */
      const declutter = () => {
        const size = map.getSize()
        type Box = { x1: number; y1: number; x2: number; y2: number }
        const hit = (a: Box, b: Box) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1
        const circles: Box[] = entries.map((e) => {
          const p = map.latLngToContainerPoint(e.marker.getLatLng())
          return { x1: p.x - e.radius - 1, y1: p.y - e.radius - 1, x2: p.x + e.radius + 1, y2: p.y + e.radius + 1 }
        })
        const placed: Box[] = []
        for (const e of [...entries].sort((a, b) => b.priority - a.priority)) {
          const p = map.latLngToContainerPoint(e.marker.getLatLng())
          const w = e.width, h = 12, r = e.radius
          const sides: Array<[string, Box]> = [
            ['right', { x1: p.x + r + 3, y1: p.y - h / 2, x2: p.x + r + 3 + w, y2: p.y + h / 2 }],
            ['left', { x1: p.x - r - 3 - w, y1: p.y - h / 2, x2: p.x - r - 3, y2: p.y + h / 2 }],
            ['top', { x1: p.x - w / 2, y1: p.y - r - 2 - h, x2: p.x + w / 2, y2: p.y - r - 2 }],
            ['bottom', { x1: p.x - w / 2, y1: p.y + r + 2, x2: p.x + w / 2, y2: p.y + r + 2 + h }],
          ]
          const el = e.label.getElement() as HTMLElement
          const free = sides.find(([, box]) =>
            box.x1 >= 0 && box.y1 >= 0 && box.x2 <= size.x && box.y2 <= size.y && !placed.some((o) => hit(box, o)) && !circles.some((c) => hit(box, c)))
          if (free) { el.dataset.pos = free[0]; el.dataset.hidden = 'false'; placed.push(free[1]) } else { el.dataset.hidden = 'true' }
        }
      }
      // Frame every region once, whatever the height of the container (the dashboard map is lower than the regions map).
      if (!fitted.current && entries.length > 0) {
        map.invalidateSize()
        map.fitBounds(L.latLngBounds(entries.map((e) => e.marker.getLatLng())), { padding: [30, 30], maxZoom: 7, animate: false })
        fitted.current = true
      }
      declutter()
      map.on('zoomend moveend resize', declutter)
      cleanup.current.push(() => map.off('zoomend moveend resize', declutter), () => { cancelClose(); map.closePopup(popup) })
    })()
    return () => {
      cancelled = true
    }
  }, [regions, scale])

  useEffect(
    () => () => {
      cleanup.current.forEach((fn) => fn())
      mapRef.current?.remove()
      mapRef.current = null
    },
    [],
  )

  const climate = scale && scale.kind !== 'risk'
  return (
    <div>
      <div ref={container} style={{ height }} className="w-full overflow-hidden rounded-xl border" role="application" aria-label="Map of the regions of Madagascar" />
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs" style={{ color: 'var(--hs-text-3)' }}>
        {climate ? (
          <div className="flex min-w-[260px] flex-1 items-center gap-3">
            <span>{scale.min.toFixed(scale.kind === 'suit' ? 0 : 1)}{scale.unit}</span>
            <span className="hs-gradient flex-1" style={{ background: `linear-gradient(to right, ${PALETTES[scale.kind as 'suit' | 'rain' | 'temp'].join(',')})` }} />
            <span>{scale.max.toFixed(scale.kind === 'suit' ? 0 : 1)}{scale.unit}</span>
          </div>
        ) : (
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {LEVELS.map((level) => (
              <li key={level} className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: LEVEL_COLOR[level] }} />{LEVEL_LABEL[level]}</li>
            ))}
          </ul>
        )}
        <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: NO_DATA_COLOR }} />No data or no model coverage</span>
      </div>
    </div>
  )
}
