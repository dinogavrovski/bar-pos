'use client'

import { useEffect, useState } from 'react'
import { MAX_NOTE_LENGTH, type UpdateTabItemInput } from '@barpos/shared'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ApiError, type TabLine } from '@/lib/api'
import { PersonChips } from './person-chips'

type Props = {
  line: TabLine | null // null = closed
  people: number
  onClose: () => void
  onSave: (lineId: number, changes: UpdateTabItemInput) => Promise<unknown>
  isPending: boolean
}

// Tap an unsent line: change who it's for, or add a note for the kitchen/bar ("no ice").
export function EditLineDialog({ line, people, onClose, onSave, isPending }: Props) {
  const [person, setPerson] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  // Start from the line's current values every time a line is opened.
  useEffect(() => {
    if (!line) return
    setPerson(line.person)
    setNote(line.note ?? '')
    setError(null)
  }, [line])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!line || isPending) return
    try {
      // Send both: the API trims the note, and an empty note clears it.
      await onSave(line.id, { person, note })
      onClose()
    } catch (err) {
      setError(
        err instanceof ApiError && err.issues[0]
          ? err.issues[0].message
          : err instanceof Error
            ? err.message
            : 'Something went wrong',
      )
    }
  }

  return (
    <Dialog open={line !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>{line?.name}</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-2">
            <Label>Who is it for</Label>
            <PersonChips people={people} value={person} onChange={setPerson} />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="line-note">Note</Label>
            <Input
              id="line-note"
              value={note}
              maxLength={MAX_NOTE_LENGTH}
              placeholder="e.g. no ice"
              onChange={(e) => setNote(e.target.value)}
              className="h-12 text-base"
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="submit" className="h-12 w-full text-base" disabled={isPending}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
