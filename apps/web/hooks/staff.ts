'use client'

import { useQuery } from '@tanstack/react-query'
import { apiFetch, type StaffMember } from '@/lib/api'

// Example to copy for hooks/tabs.ts. A query is two things:
//   queryKey: the name of this data in the cache. Same key = same cached data, shared by
//             every component that asks for it. invalidateQueries({ queryKey }) refetches it.
//   queryFn:  how to get it. Must return the data or throw (apiFetch throws ApiError).
// useQuery gives back { data, isPending, error, ... } and re-renders when they change.
export function useStaff() {
  return useQuery({
    queryKey: ['staff'],
    queryFn: () => apiFetch<StaffMember[]>('/staff'),
  })
}
