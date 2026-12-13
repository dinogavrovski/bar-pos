import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { TabSummary } from '@/lib/api'

const time = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Skopje', // stored as UTC, shown in Skopje time (ROADMAP decision)
})

type Props = {
  tabs: TabSummary[] | undefined
  isPending: boolean
  error: Error | null
}

// Presentational only: it shows what it's given and fetches nothing.
export function TabList({ tabs, isPending, error }: Props) {
  if (isPending) return <p className="text-muted-foreground">Loading tabs…</p>
  if (error) return <p className="text-destructive">Couldn&apos;t load tabs: {error.message}</p>
  if (!tabs?.length) {
    return <p className="text-muted-foreground">No open tabs. Tap “Open tab” to start one.</p>
  }

  return (
    <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      {tabs.map((tab) => (
        <li key={tab.id}>
          <Link href={`/tabs/${tab.id}`} className="block h-full rounded-xl active:scale-[0.98]">
            <Card className="h-full min-h-28 hover:bg-neutral-50">
              <CardHeader>
                <CardTitle className="text-lg">{tab.name}</CardTitle>
              </CardHeader>
              <CardContent className="flex justify-between text-sm text-muted-foreground">
                <span>
                  {tab.people} {tab.people === 1 ? 'person' : 'people'}
                </span>
                <span>{time.format(new Date(tab.openedAt))}</span>
              </CardContent>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  )
}
