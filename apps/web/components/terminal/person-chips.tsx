'use client'

import { cn } from '@/lib/utils'

type Props = {
  people: number
  value: number | null // null = shared
  onChange: (person: number | null) => void
}

// "Shared, 1, 2, 3": who the next item is for. Big enough to hit without looking twice.
export function PersonChips({ people, value, onChange }: Props) {
  const options: (number | null)[] = [null, ...Array.from({ length: people }, (_, i) => i + 1)]
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Who is it for">
      {options.map((person) => (
        <button
          key={person ?? 'shared'}
          type="button"
          role="radio"
          aria-checked={person === value}
          onClick={() => onChange(person)}
          className={cn(
            'h-11 min-w-11 rounded-full border px-4 text-sm font-medium',
            person === value
              ? 'border-neutral-900 bg-neutral-900 text-white'
              : 'bg-white hover:bg-neutral-50',
          )}
        >
          {person === null ? 'Shared' : person}
        </button>
      ))}
    </div>
  )
}
