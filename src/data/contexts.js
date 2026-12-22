import { API } from './api.js'
import { withLoading } from './loading.js'

export function getContexts(signal) {
  return withLoading(async () => {
    const response = await fetch(API.contextsUrl, { signal })
    if (!response.ok) {
      throw new Error(`Contexts request failed: HTTP ${response.status}`)
    }

    const data = await response.json()
    if (!Array.isArray(data?.contexts) || data.contexts.some(
      (context) => typeof context?.id !== 'string' || !context.id || typeof context.name !== 'string' || !context.name.trim(),
    )) {
      throw new Error('Contexts request returned an unexpected response')
    }
    return data.contexts
  })
}
