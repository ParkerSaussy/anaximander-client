import { API } from './api.js'
import snapshot from './offline-snapshot.json' with { type: 'json' }

const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
const viewRoute = /^\/api\/contexts\/([^/]+)\/views\/([^/]+)\/instances$/
const uuidPattern = new RegExp(`^${uuid}$`, 'i')

export function createAPIClient({
  api = API,
  fetch: fetchRequest = (...args) => globalThis.fetch(...args),
  healthTimeoutMs = 1500,
  requestTimeoutMs = 3000,
} = {}) {
  let state = { mode: 'checking', snapshotExportedAt: null, reason: null }
  let initialization
  const listeners = new Set()

  function setState(next) {
    state = next
    listeners.forEach((listener) => listener())
  }

  function switchToSnapshot(reason) {
    if (state.mode === 'snapshot') return
    console.warn(`Using offline API snapshot (${snapshot.exportedAt}): ${reason}`)
    setState({ mode: 'snapshot', snapshotExportedAt: snapshot.exportedAt, reason })
  }

  async function fetchBounded(url, signal, timeoutMs) {
    const controller = new AbortController()
    const combined = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal
    const timeout = setTimeout(() => controller.abort(new DOMException('API request timed out', 'TimeoutError')), timeoutMs)
    try {
      const response = await fetchRequest(url, { signal: combined, cache: 'no-store' })
      const body = await response.arrayBuffer()
      return new Response(response.status === 204 ? null : body, {
        status: response.status, statusText: response.statusText, headers: response.headers,
      })
    } finally {
      clearTimeout(timeout)
    }
  }

  function initialize() {
    if (!initialization) {
      initialization = (async () => {
        if (globalThis.navigator?.onLine === false) {
          switchToSnapshot('The browser is offline.')
          return
        }
        try {
          const response = await fetchBounded(api.healthUrl, undefined, healthTimeoutMs)
          if (!response.ok) throw new Error(`Health check failed: HTTP ${response.status}`)
          const health = await response.json()
          if (health.status !== 'ok') throw new Error('Health check returned an unexpected response.')
          setState({
            mode: 'live',
            snapshotExportedAt: health.data_source === 'snapshot' ? health.snapshot_exported_at : null,
            reason: health.data_source === 'snapshot' ? 'The server is using its offline snapshot.' : null,
          })
        } catch (error) {
          switchToSnapshot(`Server health check failed: ${error.message}`)
        }
      })()
    }
    return initialization
  }

  function offlineResponse(url) {
    const target = new URL(url)
    const base = new URL(`${api.baseUrl}/`)
    if (target.origin !== base.origin || !target.pathname.startsWith(base.pathname)) {
      throw new Error(`Not an API URL: ${url}`)
    }
    const path = `/${target.pathname.slice(base.pathname.length)}`
    const match = viewRoute.exec(path)
    const route = match ? `/api/contexts/${match[1].toLowerCase()}/views/${match[2].toLowerCase()}/instances` : path
    let body = snapshot.responses[route]
    let status = 200
    if (body === undefined) {
      status = match && (!uuidPattern.test(match[1]) || !uuidPattern.test(match[2])) ? 400 : 404
      body = { error: status === 400 ? 'Context and view IDs must be UUIDs'
        : match ? 'View not found in context' : 'Offline snapshot has no response for this route' }
    }
    const text = typeof body === 'string'
    return new Response(text ? body : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': text ? 'text/plain' : 'application/json', 'X-Anaximander-Data-Source': 'snapshot' },
    })
  }

  async function request(url, { signal } = {}) {
    signal?.throwIfAborted()
    await initialize()
    signal?.throwIfAborted()
    if (state.mode === 'snapshot') return offlineResponse(url)
    if (globalThis.navigator?.onLine === false) {
      switchToSnapshot('The browser went offline.')
      return offlineResponse(url)
    }
    try {
      const response = await fetchBounded(url, signal, requestTimeoutMs)
      signal?.throwIfAborted()
      if (response.status >= 500) {
        switchToSnapshot(`API request failed: HTTP ${response.status}`)
      }
      return state.mode === 'snapshot' ? offlineResponse(url) : response
    } catch (error) {
      signal?.throwIfAborted()
      if (!(error instanceof TypeError) && error.name !== 'TimeoutError') throw error
      switchToSnapshot(`API connection failed: ${error.message}`)
      return offlineResponse(url)
    }
  }

  return {
    initialize,
    request,
    getStatus: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

export const apiClient = createAPIClient()
