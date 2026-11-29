import { GoogleGenAI } from '@google/genai'
import { errorMessage } from '@kovar/jobs'

import type { Connect } from './live.js'

/** Gemini Live's current default model (Google's Live API docs, Nov 2026). KOVAR_VOICE_MODEL overrides it. */
export const DEFAULT_LIVE_MODEL = 'gemini-3.8-live'

/**
 * The real Live socket for `key`. The SDK defaults to API v1, which has no Live endpoint (the handshake
 * 404s); Google's docs use v1beta, and EricTechPro/jarvis connects with v1alpha. v1beta first, then
 * v1alpha if the endpoint isn't there.
 */
export function geminiConnect(key: string): Connect {
  return async (params) => {
    const attempt = (apiVersion: string) =>
      new GoogleGenAI({ apiKey: key, httpOptions: { apiVersion } }).live.connect({
        model: params.model,
        config: params.config,
        callbacks: {
          onmessage: params.callbacks.onmessage,
          onerror: params.callbacks.onerror,
          onclose: (e) => params.callbacks.onclose({ code: e.code, reason: e.reason }),
        },
      })
    try {
      return await attempt('v1beta')
    } catch (err) {
      if (!/\b404\b|not found/i.test(errorMessage(err))) throw err
      return attempt('v1alpha')
    }
  }
}
