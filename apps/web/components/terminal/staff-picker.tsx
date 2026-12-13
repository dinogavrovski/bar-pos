'use client'

import { Button } from '@/components/ui/button'
import { useStaff } from '@/hooks/staff'
import { useWaiter } from '@/lib/waiter'

// FAKED until Phase 4: tap your name instead of typing your PIN.
export function StaffPicker() {
  const { setWaiter } = useWaiter()
  const staff = useStaff()

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
      <h1 className="text-3xl font-semibold">Who are you?</h1>

      {staff.isPending && <p className="text-muted-foreground">Loading staff…</p>}
      {staff.error && (
        <p className="text-destructive">Couldn&apos;t load staff: {staff.error.message}</p>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {staff.data?.map((member) => (
          <Button
            key={member.id}
            variant="outline"
            className="h-24 flex-col text-xl"
            onClick={() => setWaiter({ id: member.id, name: member.name })}
          >
            {member.name}
            {member.role === 'admin' && (
              <span className="text-xs font-normal text-muted-foreground">manager</span>
            )}
          </Button>
        ))}
      </div>
    </main>
  )
}
