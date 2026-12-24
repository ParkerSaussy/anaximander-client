import { API } from './api.js'
import { apiClient } from './apiClient.js'
import { withLoading } from './loading.js'

export function getContexts(signal) {
  return withLoading(async () => {
    const response = await apiClient.request(API.contextsUrl, { signal })
    if (!response.ok) {
      throw new Error(`Contexts request failed: HTTP ${response.status}`)
    }

    const data = await response.json()
    if (!Array.isArray(data?.contexts) || data.contexts.some((context) => {
      if (typeof context?.id !== 'string' || !context.id ||
          typeof context.name !== 'string' || !context.name.trim() ||
          (context.description_long != null && typeof context.description_long !== 'string') ||
          (context.time_range != null && typeof context.time_range !== 'string') ||
          !Array.isArray(context.views)) return true
      const ids = new Set()
      return context.views.some((view) => {
        if (typeof view?.id !== 'string' || !view.id || ids.has(view.id) ||
            typeof view.name !== 'string' || !view.name.trim() ||
            (view.timeframe != null && typeof view.timeframe !== 'string') ||
            (view.description_long != null && typeof view.description_long !== 'string') ||
            (view.index != null && !Number.isInteger(view.index))) return true
        ids.add(view.id)
        return false
      })
    })) {
      throw new Error('Contexts request returned an unexpected response')
    }
    return data.contexts
  })
}
