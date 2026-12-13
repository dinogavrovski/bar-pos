import { currentWaiterId } from './waiter'

// What the API sends back. Dates arrive as ISO strings in JSON, not Date objects.
export type StaffMember = { id: number; name: string; role: 'admin' | 'normal' }
export type TabSummary = { id: number; name: string; people: number; openedAt: string }

// GET /api/items: one menu entry. price is in cents.
export type MenuItem = {
  id: number
  name: string
  description: string | null
  category: string
  station: 'bar' | 'kitchen'
  price: number
}

// One unit on a tab (tab_items row + the item's name). person null = shared by the table.
// sentAt null = not printed yet, so it can still be changed.
export type TabLine = {
  id: number
  itemId: number
  name: string
  price: number
  person: number | null
  note: string | null
  sentAt: string | null
}

// GET /api/tabs/:id
export type TabDetail = TabSummary & { closedAt: string | null; items: TabLine[] }

export type Issue = { path: PropertyKey[]; message: string }

// Thrown for every non-2xx answer. `issues` is filled for 400s (see apps/api/src/http.ts),
// so a form can show each message under its own field.
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly issues: Issue[] = [],
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/**
 * fetch() for our API: same-origin /api/... (Next forwards it to Fastify), JSON in and out,
 * the waiter's id in the x-user-id header, and an ApiError instead of a silent bad response.
 *
 *   apiFetch<TabSummary[]>('/tabs')
 *   apiFetch<TabSummary>('/tabs', { method: 'POST', body: { name: 'Table 4', people: 2 } })
 */
export async function apiFetch<T>(
  path: string,
  { method = 'GET', body }: { method?: string; body?: unknown } = {},
): Promise<T> {
  const headers: Record<string, string> = {}
  const waiterId = currentWaiterId()
  if (waiterId !== null) headers['x-user-id'] = String(waiterId)
  if (body !== undefined) headers['content-type'] = 'application/json'

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  const data: unknown = res.headers.get('content-type')?.includes('application/json')
    ? await res.json()
    : undefined

  if (!res.ok) {
    const error = (data ?? {}) as { error?: string; issues?: Issue[] }
    throw new ApiError(res.status, error.error ?? `Request failed (${res.status})`, error.issues)
  }
  return data as T
}
