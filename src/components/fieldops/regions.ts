/**
 * Region options for filters and forms. Single source of truth: src/lib/regions.ts
 * (mirrors the backend registry, including Betsiboka).
 */
import { REGIONS as ALL_REGIONS } from '#/lib/regions'

export const REGIONS: Array<{ id: string; name: string }> = ALL_REGIONS.map((r) => ({ id: r.id, name: r.name }))
export const regionOptions = () => REGIONS
export const regionLabel = (id: string) => REGIONS.find((r) => r.id === id)?.name ?? id
