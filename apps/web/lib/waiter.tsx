'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError } from './api'

// FAKED until Phase 4 (see ROADMAP "Things I faked"): "who is using the terminal" is just
// whatever waiter was tapped in the staff picker, remembered in localStorage.
// Phase 4 replaces this with a PIN login session.

export type Waiter = { id: number; name: string }

const STORAGE_KEY = 'barpos.waiter'

type WaiterContext = {
  waiter: Waiter | null
  // false until localStorage has been read in the browser (it doesn't exist on the server)
  ready: boolean
  setWaiter: (waiter: Waiter | null) => void
}

const Context = createContext<WaiterContext | null>(null)

// The saved waiter, or null if there is none or the value is broken (an old format, a
// half-written value): a bad value must never crash the terminal, just show the picker again.
function readSavedWaiter(): Waiter | null {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (!saved) return null
  try {
    const parsed: unknown = JSON.parse(saved)
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      typeof (parsed as Waiter).id === 'number' &&
      typeof (parsed as Waiter).name === 'string'
    ) {
      return parsed as Waiter
    }
  } catch {
    // fall through: treat it as no waiter
  }
  localStorage.removeItem(STORAGE_KEY)
  return null
}

export function WaiterProvider({ children }: { children: React.ReactNode }) {
  const [waiter, setWaiterState] = useState<Waiter | null>(null)
  const [ready, setReady] = useState(false)

  const queryClient = useQueryClient()

  useEffect(() => {
    setWaiterState(readSavedWaiter())
    setReady(true)
  }, [])

  function setWaiter(next: Waiter | null) {
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    else localStorage.removeItem(STORAGE_KEY)
    setWaiterState(next)
  }

  // A 401 means the API doesn't know the remembered waiter (e.g. the demo data was reset):
  // forget them and show the picker, instead of a screen stuck on "Pick who you are first".
  useEffect(() => {
    const forgetOn401 = (error: unknown) => {
      if (error instanceof ApiError && error.status === 401) {
        localStorage.removeItem(STORAGE_KEY)
        setWaiterState(null)
      }
    }
    const unsubscribeQueries = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error') forgetOn401(event.action.error)
    })
    const unsubscribeMutations = queryClient.getMutationCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error') forgetOn401(event.action.error)
    })
    return () => {
      unsubscribeQueries()
      unsubscribeMutations()
    }
  }, [queryClient])

  return <Context.Provider value={{ waiter, ready, setWaiter }}>{children}</Context.Provider>
}

export function useWaiter() {
  const context = useContext(Context)
  if (!context) throw new Error('useWaiter must be used inside <WaiterProvider>')
  return context
}

// apiFetch reads the id from here (outside React), so it sends the header on every request.
export function currentWaiterId(): number | null {
  if (typeof window === 'undefined') return null
  return readSavedWaiter()?.id ?? null
}
