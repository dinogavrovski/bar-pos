'use client'

import { useRef, useState } from 'react'
import { openTabInput, type OpenTabInput } from '@barpos/shared'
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
import { ApiError, type Issue } from '@/lib/api'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (input: OpenTabInput) => Promise<unknown>
  isPending: boolean
}

type FieldErrors = Partial<Record<'name' | 'people' | 'form', string>>

// First issue per field, e.g. { name: 'Name is required' }.
function toFieldErrors(issues: Issue[]): FieldErrors {
  const errors: FieldErrors = {}
  for (const issue of issues) {
    const field = issue.path[0] === 'name' || issue.path[0] === 'people' ? issue.path[0] : 'form'
    errors[field] ??= issue.message
  }
  return errors
}

export function OpenTabDialog({ open, onOpenChange, onSubmit, isPending }: Props) {
  const [name, setName] = useState('')
  const [people, setPeople] = useState(2)
  const [errors, setErrors] = useState<FieldErrors>({})
  // Set the moment a submit starts. `isPending` only disables the button after a re-render,
  // so a fast double tap could otherwise send two POSTs and open the same tab twice.
  const submitting = useRef(false)

  // A field's message goes away as soon as the waiter starts fixing that field.
  function clearError(field: 'name' | 'people') {
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  function reset() {
    setName('')
    setPeople(2)
    setErrors({})
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (submitting.current) return
    // The SAME schema the API uses: instant feedback here, and the API checks again anyway.
    const result = openTabInput.safeParse({ name, people })
    if (!result.success) {
      setErrors(toFieldErrors(result.error.issues))
      return
    }
    submitting.current = true
    try {
      await onSubmit(result.data)
      reset()
      onOpenChange(false)
    } catch (err) {
      setErrors(
        err instanceof ApiError && err.issues.length
          ? toFieldErrors(err.issues)
          : { form: err instanceof Error ? err.message : 'Something went wrong' },
      )
    } finally {
      submitting.current = false
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset()
        onOpenChange(next)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
          <DialogHeader>
            <DialogTitle className="text-xl">Open a tab</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-2">
            <Label htmlFor="tab-name">Name</Label>
            <Input
              id="tab-name"
              autoFocus
              className="h-12 text-lg"
              placeholder="e.g. Table 4, Marko's group"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                clearError('name')
              }}
              aria-invalid={Boolean(errors.name)}
            />
            {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
          </div>

          <div className="flex flex-col gap-2">
            <Label>People</Label>
            <div className="flex items-center gap-4">
              <Button
                type="button"
                variant="outline"
                className="size-12 text-2xl"
                onClick={() => {
                  setPeople((n) => Math.max(1, n - 1))
                  clearError('people')
                }}
                aria-label="One person fewer"
              >
                −
              </Button>
              <span className="w-10 text-center text-2xl tabular-nums">{people}</span>
              <Button
                type="button"
                variant="outline"
                className="size-12 text-2xl"
                onClick={() => {
                  setPeople((n) => n + 1)
                  clearError('people')
                }}
                aria-label="One person more"
              >
                +
              </Button>
            </div>
            {errors.people && <p className="text-sm text-destructive">{errors.people}</p>}
          </div>

          {errors.form && <p className="text-sm text-destructive">{errors.form}</p>}

          <DialogFooter>
            <Button type="submit" className="h-12 w-full text-lg" disabled={isPending}>
              {isPending ? 'Opening…' : 'Open tab'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
