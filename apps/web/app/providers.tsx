'use client'

import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WaiterProvider } from '@/lib/waiter'

// Client-side providers for the whole app.
// The QueryClient holds TanStack Query's cache: every useQuery reads from it and every
// invalidateQueries marks parts of it stale. useState makes sure each browser tab creates
// exactly ONE client (not a new, empty cache on every render).
export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // A tab list 5 seconds old is fine; don't refetch on every focus or mount.
            staleTime: 5_000,
            // The API answers 401/400 on purpose; retrying those only delays the error.
            retry: 1,
          },
        },
      }),
  )

  return (
    <QueryClientProvider client={queryClient}>
      <WaiterProvider>{children}</WaiterProvider>
    </QueryClientProvider>
  )
}
