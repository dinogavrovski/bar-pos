'use client'

import type { OpenTabInput } from '@barpos/shared'
import { type TabSummary, apiFetch } from '@/lib/api'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useWaiter } from '@/lib/waiter'

export function useTabs() {
  const { waiter } = useWaiter()
  return useQuery({
    queryKey: ['tabs', waiter?.id],
    queryFn: () => apiFetch<TabSummary[]>('/tabs'),
  })
}

export function useOpenTab() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: OpenTabInput) =>
      apiFetch<TabSummary>('/tabs', { method: 'POST', body: input }),

    onSuccess: () => {
      return queryClient.invalidateQueries({ queryKey: ['tabs'] })
    },
  })
}
