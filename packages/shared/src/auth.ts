import { z } from 'zod'

export const loginInput = z.object({
  pin: z.string({ error: 'Enter your PIN' }).regex(/^\d{4}$/, { error: 'PIN must be 4 digits' }),
})
export type LoginInput = z.infer<typeof loginInput>
