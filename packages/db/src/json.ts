/** A JSON array column's items; empty when it is malformed or not an array. */
export function jsonArray(text: string): unknown[] {
  try {
    const v: unknown = JSON.parse(text)
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

export function jsonObject(text: string): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(text)
    return typeof v === 'object' && v !== null && !Array.isArray(v) ? Object.fromEntries(Object.entries(v)) : {}
  } catch {
    return {}
  }
}

export const strings = (v: unknown[]): string[] => v.filter((x): x is string => typeof x === 'string')

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/** A short random id, as the other stores make them. */
export const newId = () => crypto.randomUUID().replaceAll('-', '').slice(0, 18)
