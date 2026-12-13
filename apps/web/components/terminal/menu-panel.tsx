'use client'

import { useMemo, useState } from 'react'
import { formatDenars } from '@barpos/shared'
import { Input } from '@/components/ui/input'
import type { MenuItem } from '@/lib/api'
import { cn } from '@/lib/utils'

type Props = {
  menu: MenuItem[]
  onPick: (item: MenuItem) => void
  disabled?: boolean
}

// Left side of the tab screen: category buttons, a search box, and the items as big buttons.
// Typing in the search searches the WHOLE menu (whatever category is picked), by item name
// or category name.
export function MenuPanel({ menu, onPick, disabled }: Props) {
  // Categories in menu order (the API sorts by category), each listed once.
  const categories = useMemo(() => [...new Set(menu.map((item) => item.category))], [menu])
  const [category, setCategory] = useState<string | undefined>(undefined)
  const [search, setSearch] = useState('')

  const current = category ?? categories[0]
  const query = search.trim().toLocaleLowerCase('mk')
  const shown = query
    ? // Name OR category: "кафе" finds every coffee, even "Еспресо".
      menu.filter((item) => `${item.name} ${item.category}`.toLocaleLowerCase('mk').includes(query))
    : menu.filter((item) => item.category === current)

  return (
    <section className="flex min-h-0 flex-col gap-3">
      <Input
        type="search"
        placeholder="Search the menu…"
        aria-label="Search the menu"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="h-12 text-base"
      />

      {!query && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Categories">
          {categories.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={name === current}
              onClick={() => setCategory(name)}
              className={cn(
                'h-11 rounded-lg border px-3 text-sm font-medium',
                name === current
                  ? 'border-neutral-900 bg-neutral-900 text-white'
                  : 'bg-white hover:bg-neutral-50',
              )}
            >
              {name}
            </button>
          ))}
        </div>
      )}

      {shown.length === 0 ? (
        <p className="text-muted-foreground">Nothing on the menu matches “{search.trim()}”.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 overflow-y-auto md:grid-cols-3 xl:grid-cols-4">
          {shown.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onPick(item)}
                className="flex h-full min-h-20 w-full flex-col justify-between rounded-xl border bg-white p-3 text-left hover:bg-neutral-50 active:scale-[0.98] disabled:opacity-50"
              >
                <span className="font-medium leading-tight">{item.name}</span>
                <span className="text-sm text-muted-foreground">{formatDenars(item.price)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
