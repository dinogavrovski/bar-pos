'use client'

import { formatDenars } from '@barpos/shared'
import type { TabLine } from '@/lib/api'
import { cn } from '@/lib/utils'

type Props = {
  lines: TabLine[]
  people: number
  onSelect: (line: TabLine) => void
  readOnly?: boolean // a closed tab: nothing can be changed
}

// A line still waiting for the server has a temporary id (an optimistic update): shown
// faded, and it can't be tapped yet, since the API doesn't know its id.
const isTemporary = (line: TabLine) => line.id < 0

// Right side of the tab screen: the lines grouped by person, shared last, and the total.
// An unsent line can be tapped to change its person or note.
export function TabLines({ lines, people, onSelect, readOnly = false }: Props) {
  if (lines.length === 0) {
    return <p className="text-muted-foreground">Nothing on this tab yet. Tap an item to add it.</p>
  }

  // Every person up to `people`, or higher if a line says so (it shouldn't happen, but a line
  // must never be counted in the total without being on the screen).
  const highestPerson = Math.max(people, ...lines.map((line) => line.person ?? 0))
  const groups: { title: string; lines: TabLine[] }[] = [
    ...Array.from({ length: highestPerson }, (_, i) => ({
      title: `Person ${i + 1}`,
      lines: lines.filter((line) => line.person === i + 1),
    })),
    { title: 'Shared', lines: lines.filter((line) => line.person === null) },
  ].filter((group) => group.lines.length > 0)

  // The tab is the bill: its total is always derived from its lines, never stored.
  const total = lines.reduce((sum, line) => sum + line.price, 0)

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <div className="flex flex-col gap-4 overflow-y-auto">
        {groups.map((group) => (
          <section key={group.title}>
            <h3 className="mb-1 text-sm font-semibold text-muted-foreground">{group.title}</h3>
            <ul className="flex flex-col gap-1">
              {group.lines.map((line) => {
                const editable = !readOnly && !line.sentAt && !isTemporary(line)
                return (
                  <li key={line.id}>
                    <button
                      type="button"
                      disabled={!editable}
                      onClick={() => onSelect(line)}
                      className={cn(
                        'flex w-full items-start justify-between gap-3 rounded-lg border bg-white px-3 py-2 text-left',
                        editable && 'hover:bg-neutral-50',
                        isTemporary(line) && 'opacity-50',
                      )}
                    >
                      <span>
                        <span className="font-medium">{line.name}</span>
                        {line.note && (
                          <span className="block text-sm italic text-muted-foreground">
                            {line.note}
                          </span>
                        )}
                      </span>
                      <span className="flex shrink-0 flex-col items-end">
                        <span>{formatDenars(line.price)}</span>
                        {!line.sentAt && (
                          <span className="text-xs font-medium text-amber-700">not sent</span>
                        )}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>

      <div className="flex items-baseline justify-between border-t pt-3">
        <span className="text-lg font-semibold">Total</span>
        <span className="text-2xl font-semibold" data-testid="tab-total">
          {formatDenars(total)}
        </span>
      </div>
    </div>
  )
}
