import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js'

import { errorMessage } from '../errors.js'

// How MCP tools answer: pretty JSON (or plain text) on success, the error message on failure.

const ok = (data: unknown): CallToolResult => ({
  content: [{ type: 'text', text: typeof data === 'string' ? data : JSON.stringify(data, null, 2) }],
})

const fail = (err: unknown): CallToolResult => ({ isError: true, content: [{ type: 'text', text: errorMessage(err) }] })

/** A tool handler that returns its result (or throws); the answer is formatted by `ok`/`fail`. */
export const safe =
  <A>(fn: (args: A) => Promise<unknown>) =>
  async (args: A): Promise<CallToolResult> => {
    try {
      return ok(await fn(args))
    } catch (err) {
      return fail(err)
    }
  }
