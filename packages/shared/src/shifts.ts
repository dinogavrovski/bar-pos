import { z } from 'zod'

export const MAX_STARTING_CASH_DEN = 10_000
export const MAX_COUNTED_CASH_DEN = 300_000

export const openShiftInput = z.object({
  startingCash: z
    .number({ error: 'Enter the starting cash' })
    .int({ error: 'Starting cash must be a whole number' })
    .min(0, { error: "Starting cash can't be negative" })
    .max(MAX_STARTING_CASH_DEN * 100, {
      error: `Starting cash must be at most ${MAX_STARTING_CASH_DEN} den`,
    }),
})

export const closeShiftInput = z.object({
  countedCash: z
    .number({ error: 'Enter the counted cash' })
    .int({ error: 'Counted cash must be a whole number' })
    .min(0, { error: "Counted cash can't be negative" })
    .max(MAX_COUNTED_CASH_DEN * 100, {
      error: `Counted cash must be at most ${MAX_COUNTED_CASH_DEN} den`,
    }),
})

export type OpenShiftInput = z.infer<typeof openShiftInput>
export type CloseShiftInput = z.infer<typeof closeShiftInput>
