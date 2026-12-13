'use client'

import { useQuery } from '@tanstack/react-query'
import { apiFetch, type MenuItem } from '@/lib/api'
import { useWaiter } from '@/lib/waiter'

// The whole menu, loaded once. staleTime Infinity: it's never considered old, so it isn't
// refetched every time a tab screen opens (the menu changes maybe once a season).
// Categories and search filter this array in the browser: no request per keystroke.
// Keyed by waiter (like ['tabs', id]): the API serves the menu of the waiter's venue, so a
// waiter from another venue on the same browser must never get this one from the cache.
export function useMenu() {
  const { waiter } = useWaiter()
  return useQuery({
    queryKey: ['menu', waiter?.id],
    queryFn: () => apiFetch<MenuItem[]>('/items'),
    staleTime: Infinity,
  })
}
