'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { OpenTabDialog } from '@/components/terminal/open-tab-dialog'
import { StaffPicker } from '@/components/terminal/staff-picker'
import { TabList } from '@/components/terminal/tab-list'
import { useOpenTab, useTabs } from '@/hooks/tabs'
import { useWaiter } from '@/lib/waiter'

// The order terminal. A client component: it's all taps, state and API calls,
// so it runs in the browser (the /status page is the server-rendered one).
export default function TerminalPage() {
  const { waiter, ready } = useWaiter()

  if (!ready) return null // localStorage not read yet: don't flash the picker
  if (!waiter) return <StaffPicker />
  return <TabsScreen waiterName={waiter.name} />
}

function TabsScreen({ waiterName }: { waiterName: string }) {
  const { setWaiter } = useWaiter()
  const [dialogOpen, setDialogOpen] = useState(false)
  const tabs = useTabs()
  const openTab = useOpenTab()

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Logged in as</p>
          <h1 className="text-2xl font-semibold">{waiterName}</h1>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" className="h-12 px-5 text-base" onClick={() => setWaiter(null)}>
            Switch waiter
          </Button>
          <Button className="h-12 px-6 text-base" onClick={() => setDialogOpen(true)}>
            Open tab
          </Button>
        </div>
      </header>

      <TabList tabs={tabs.data} isPending={tabs.isPending} error={tabs.error} />

      <OpenTabDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={openTab.mutateAsync}
        isPending={openTab.isPending}
      />
    </main>
  )
}
