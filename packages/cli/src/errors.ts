import { z } from 'zod'

// The command stands alone (it is published on its own), so it can't use @kovar/jobs' errors: these
// are the same shapes.

/** An Error carrying the HTTP status kovar answered with. */
export const httpError = (status: number, message: string) => Object.assign(new Error(message), { status })

/** A readable message for anything thrown (zod issues are listed field by field). */
export function errorMessage(err: unknown): string {
  if (err instanceof z.ZodError) return err.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`).join('; ')
  return err instanceof Error ? err.message : String(err)
}

/** `undefined` for malformed input instead of throwing. */
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}
