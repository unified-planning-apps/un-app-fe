/**
 * Global search (Ctrl+K / Cmd+K): jump to a page or a region.
 */
import { useNavigate } from '@tanstack/react-router'
import { MapPin } from 'lucide-react'
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '#/components/ui/command'
import { REGIONS } from '#/lib/regions'

export interface PaletteItem {
  to: string
  label: string
  icon: React.ReactNode
}

export default function CommandPalette({ open, onOpenChange, pages }: { open: boolean; onOpenChange: (open: boolean) => void; pages: PaletteItem[] }) {
  const navigate = useNavigate()
  const go = (to: string) => {
    onOpenChange(false)
    navigate({ to: to as never })
  }
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="Search" description="Search pages and regions">
      <CommandInput placeholder="Search a page or a region" />
      <CommandList>
        <CommandEmpty>No result found.</CommandEmpty>
        <CommandGroup heading="Pages">
          {pages.map((p) => (
            <CommandItem key={p.to} value={`page ${p.label}`} onSelect={() => go(p.to)}>
              {p.icon}
              {p.label}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Regions">
          {REGIONS.map((r) => (
            <CommandItem key={r.id} value={`region ${r.name} ${r.chef_lieu}`} onSelect={() => go(`/admin/regions/${r.id}/insight/ai`)}>
              <MapPin />
              {r.name}
              <span className="ml-auto text-xs text-muted-foreground">{r.chef_lieu}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  )
}
