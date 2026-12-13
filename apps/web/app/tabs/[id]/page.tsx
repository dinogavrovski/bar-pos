'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { EditLineDialog } from '@/components/terminal/edit-line-dialog'
import { MenuPanel } from '@/components/terminal/menu-panel'
import { PersonChips } from '@/components/terminal/person-chips'
import { StaffPicker } from '@/components/terminal/staff-picker'
import { TabLines } from '@/components/terminal/tab-lines'
import { Button } from '@/components/ui/button'
import { useMenu } from '@/hooks/menu'
import { useAddItem, useTab, useUpdateTabItem } from '@/hooks/tab'
import type { TabLine } from '@/lib/api'
import { useWaiter } from '@/lib/waiter'

// One tab: the menu on the left, the tab's lines on the right.
export default function TabPage() {
  const { waiter, ready } = useWaiter()
  const tabId = Number(useParams<{ id: string }>().id)

  if (!ready) return null
  if (!waiter) return <StaffPicker />
  return <TabScreen tabId={tabId} />
}

function TabScreen({ tabId }: { tabId: number }) {
  const tab = useTab(tabId)
  const menu = useMenu()
  const addItem = useAddItem(tabId)
  const updateLine = useUpdateTabItem(tabId)
  // Who the next tapped item is for. Starts as shared; stays on the last pick, so a round
  // for person 2 is just taps.
  const [person, setPerson] = useState<number | null>(null)
  const [editing, setEditing] = useState<TabLine | null>(null)
  // The last refused add. Kept here, not read from addItem.error: useMutation only remembers
  // its LAST call, so a later successful tap would hide an earlier failure.
  const [addError, setAddError] = useState<string | null>(null)

  if (tab.isPending) return <p className="p-6 text-muted-foreground">Loading tab…</p>
  if (tab.error) {
    return (
      <main className="flex flex-col items-start gap-4 p-6">
        <p className="text-destructive">Couldn&apos;t load this tab: {tab.error.message}</p>
        <BackButton />
      </main>
    )
  }

  const closed = tab.data.closedAt !== null

  return (
    <main className="mx-auto grid h-dvh max-w-7xl grid-rows-[auto_1fr] gap-4 p-4 lg:p-6">
      <header className="flex flex-wrap items-center gap-4">
        <BackButton />
        <div>
          <h1 className="text-2xl font-semibold">{tab.data.name}</h1>
          <p className="text-sm text-muted-foreground">
            {tab.data.people} {tab.data.people === 1 ? 'person' : 'people'}
            {closed && ' · closed'}
          </p>
        </div>
      </header>

      <div className="grid min-h-0 gap-6 lg:grid-cols-[1fr_380px]">
        {menu.isPending ? (
          <p className="text-muted-foreground">Loading the menu…</p>
        ) : menu.error ? (
          <p className="text-destructive">Couldn&apos;t load the menu: {menu.error.message}</p>
        ) : (
          <MenuPanel
            menu={menu.data}
            disabled={closed}
            onPick={(item) => {
              setAddError(null) // a new tap clears the old message
              // mutateAsync, not mutate({ onError }): callbacks passed to mutate() only fire
              // for the LATEST call, but every mutateAsync call has its own promise.
              addItem
                .mutateAsync({ item, person })
                .catch((error: Error) => setAddError(`Couldn't add ${item.name}: ${error.message}`))
            }}
          />
        )}

        <aside className="flex min-h-0 flex-col gap-4 rounded-2xl bg-neutral-50 p-4">
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">Next item is for</p>
            <PersonChips people={tab.data.people} value={person} onChange={setPerson} />
          </div>

          {addError && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-destructive">
              {addError}
            </p>
          )}

          <TabLines
            lines={tab.data.items}
            people={tab.data.people}
            onSelect={setEditing}
            readOnly={closed}
          />
        </aside>
      </div>

      <EditLineDialog
        line={editing}
        people={tab.data.people}
        onClose={() => setEditing(null)}
        onSave={(lineId, changes) => updateLine.mutateAsync({ lineId, changes })}
        isPending={updateLine.isPending}
      />
    </main>
  )
}

function BackButton() {
  return (
    <Button
      variant="outline"
      className="h-12 px-5 text-base"
      nativeButton={false}
      render={<Link href="/" />}
    >
      ← Tabs
    </Button>
  )
}
