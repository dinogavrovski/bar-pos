'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { UpdateTabItemInput } from '@barpos/shared'
import { apiFetch, type MenuItem, type TabDetail, type TabLine } from '@/lib/api'

// The cache key for one tab. A function, so every hook spells it the same way.
export const tabKey = (tabId: number) => ['tab', tabId] as const

// One tab with its lines (GET /api/tabs/:id).
export function useTab(tabId: number) {
  return useQuery({
    queryKey: tabKey(tabId),
    queryFn: () => apiFetch<TabDetail>(`/tabs/${tabId}`),
  })
}

// What the screen passes when a menu item is tapped. The whole MenuItem (not just its id),
// so an optimistic line can show the name and price before the server answers.
export type AddItemVariables = { item: MenuItem; person: number | null }

// Temporary ids for optimistic lines: -1, -2, -3... Shared by every tap (module level, not
// inside the hook), and it only ever counts down, so two lines can never get the same id, even
// for taps in the same millisecond. Negative, because real ids from Postgres start at 1.
let nextTemporaryId = -1

// Tap a menu item: the line shows at once (optimistic), and is rolled back if the API refuses.
export function useAddItem(tabId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    // Names this tab's adds, so onSettled can ask "are other adds still running?".
    mutationKey: ['addItem', tabId],
    mutationFn: ({ item, person }: AddItemVariables) =>
      apiFetch<TabLine[]>(`/tabs/${tabId}/items`, {
        method: 'POST',
        body: { items: [{ itemId: item.id, quantity: 1, person: person ?? undefined }] },
      }),
    onMutate: async ({ item, person }) => {
      await queryClient.cancelQueries({ queryKey: tabKey(tabId) })
      const temporaryId = nextTemporaryId-- // this tap's id; the next tap gets one lower
      queryClient.setQueryData<TabDetail>(tabKey(tabId), (old) =>
        old
          ? {
              ...old, // copy the tab: name, people, openedAt… stay the same
              items: [
                ...old.items, // copy the existing lines
                {
                  id: temporaryId,
                  itemId: item.id,
                  name: item.name,
                  price: item.price,
                  person,
                  note: null,
                  sentAt: null,
                },
              ],
            }
          : old,
      )
      return { temporaryId }
    },
    // Remove only THIS tap's line. Restoring a snapshot from before the tap would also wipe
    // the lines of other taps that are still on their way to the server.
    onError: (_error, _variables, context) => {
      queryClient.setQueryData<TabDetail>(
        tabKey(tabId),
        (old) =>
          old && { ...old, items: old.items.filter((line) => line.id !== context?.temporaryId) },
      )
    },
    // Refetch only when this is the last add still running (it counts itself): an earlier
    // refetch could land before the other POSTs are saved and drop their temporary lines.
    onSettled: () =>
      queryClient.isMutating({ mutationKey: ['addItem', tabId] }) === 1
        ? queryClient.invalidateQueries({ queryKey: tabKey(tabId) })
        : undefined,
  })
}

// Change an unsent line's person or note (PATCH). Not optimistic: it's a dialog with a Save
// button, so waiting for the server is fine, and errors show under the fields.
export function useUpdateTabItem(tabId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ lineId, changes }: { lineId: number; changes: UpdateTabItemInput }) =>
      apiFetch<TabLine>(`/tabs/${tabId}/items/${lineId}`, { method: 'PATCH', body: changes }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tabKey(tabId) }),
  })
}
