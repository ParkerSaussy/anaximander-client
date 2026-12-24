import { test } from 'node:test'
import assert from 'node:assert/strict'
import { API, createAPI } from '../src/data/api.js'
import { createAPIClient } from '../src/data/apiClient.js'
import snapshot from '../src/data/offline-snapshot.json' with { type: 'json' }
import { buildViewData, prepareContext } from '../src/data/viewInstances.js'

const json = (body, status = 200) => new Response(JSON.stringify(body), { status })
const waitForAbort = (_url, { signal }) => new Promise((resolve, reject) => {
  signal.addEventListener('abort', () => reject(signal.reason), { once: true })
})

test('one shared launch health check routes healthy calls to the live API', async () => {
  const calls = []
  const client = createAPIClient({ fetch: async (url) => {
    calls.push(url)
    return json(url === API.healthUrl ? { status: 'ok' } : { live: true })
  } })
  await Promise.all([client.initialize(), client.request(API.contextsUrl), client.request(API.nodeTypesUrl)])
  assert.equal(calls.filter((url) => url === API.healthUrl).length, 1)
  assert.deepEqual(await (await client.request(API.contextsUrl)).json(), { live: true })
  assert.equal(client.getStatus().mode, 'live')
})

test('failed startup serves every route from the bundled snapshot without more network calls', async (t) => {
  t.mock.method(console, 'warn', () => {})
  let calls = 0
  const api = createAPI('https://unavailable.example/backend/')
  const client = createAPIClient({ api, fetch: async () => { calls += 1; throw new TypeError('Network unavailable') } })
  const states = []
  const unsubscribe = client.subscribe(() => states.push(client.getStatus().mode))
  for (const [path, expected] of Object.entries(snapshot.responses)) {
    const response = await client.request(`${api.baseUrl}${path}`)
    assert.equal(response.status, 200, path)
    assert.equal(response.headers.get('X-Anaximander-Data-Source'), 'snapshot')
    assert.deepEqual(typeof expected === 'string' ? await response.text() : await response.json(), expected, path)
  }
  assert.equal(calls, 1)
  assert.deepEqual(states, ['snapshot'])
  assert.equal(client.getStatus().snapshotExportedAt, snapshot.exportedAt)
  unsubscribe()
  for (const context of snapshot.responses['/api/contexts'].contexts) {
    assert.ok(prepareContext(context).view)
    for (const view of context.views) {
      const body = await (await client.request(api.viewInstances(context.id, view.id))).json()
      assert.doesNotThrow(() => buildViewData(body))
    }
  }
})

test('health and API timeouts, including stalled response bodies, switch to snapshot data', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const client = createAPIClient({ healthTimeoutMs: 20, fetch: waitForAbort })
  const start = performance.now()
  const response = await client.request(API.contextsUrl)
  assert.deepEqual(await response.json(), snapshot.responses['/api/contexts'])
  assert.ok(performance.now() - start < 1000)
  assert.equal(client.getStatus().mode, 'snapshot')

  const stalled = createAPIClient({
    requestTimeoutMs: 20,
    fetch: async (url, options) => {
      if (url === API.healthUrl) return json({ status: 'ok' })
      return { arrayBuffer: () => waitForAbort(url, options) }
    },
  })
  assert.deepEqual(await (await stalled.request(API.nodeTypesUrl)).json(), snapshot.responses['/api/node-types'])
  assert.equal(stalled.getStatus().mode, 'snapshot')
})

test('network loss or HTTP 5xx switches all subsequent routes without repeated waits', async (t) => {
  t.mock.method(console, 'warn', () => {})
  for (const failure of [() => { throw new TypeError('Disconnected') }, () => json({}, 503)]) {
    let calls = 0
    const client = createAPIClient({ fetch: async (url) => {
      calls += 1
      return url === API.healthUrl ? json({ status: 'ok' }) : failure()
    } })
    assert.deepEqual(await (await client.request(API.contextsUrl)).json(), snapshot.responses['/api/contexts'])
    assert.deepEqual(await (await client.request(API.nodeTypesUrl)).json(), snapshot.responses['/api/node-types'])
    assert.equal(calls, 2)
    assert.equal(client.getStatus().mode, 'snapshot')
  }
})

test('cancellation and live HTTP 4xx responses do not silently select offline mode', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const client = createAPIClient({ fetch: async (url, options) =>
    url === API.healthUrl ? json({ status: 'ok' }) : waitForAbort(url, options),
  })
  await client.initialize()
  const controller = new AbortController()
  const pending = client.request(API.contextsUrl, { signal: controller.signal })
  await new Promise((resolve) => setTimeout(resolve, 0))
  controller.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  assert.equal(client.getStatus().mode, 'live')
  await assert.rejects(client.request(API.contextsUrl, { signal: controller.signal }), { name: 'AbortError' })

  const notFound = createAPIClient({ fetch: async (url) =>
    url === API.healthUrl ? json({ status: 'ok' }) : json({ error: 'Missing' }, 404),
  })
  assert.equal((await notFound.request(API.contextsUrl)).status, 404)
  assert.equal(notFound.getStatus().mode, 'live')
})

test('snapshot mode preserves invalid-ID and context-scoped missing-view errors', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const client = createAPIClient({ fetch: async () => json({}, 503) })
  assert.equal((await client.request(API.viewInstances('invalid', 'invalid'))).status, 400)
  const context = snapshot.responses['/api/contexts'].contexts[0]
  const missing = await client.request(API.viewInstances('00000000-0000-0000-0000-000000000000', context.views[0].id))
  assert.equal(missing.status, 404)
  assert.deepEqual(await missing.json(), { error: 'View not found in context' })
  assert.deepEqual(await (await client.request(API.viewInstances(context.id.toUpperCase(), context.views[0].id.toUpperCase()))).json(),
    snapshot.responses[`/api/contexts/${context.id}/views/${context.views[0].id}/instances`])
})

test('a live server already serving snapshot data reports the snapshot date', async () => {
  const client = createAPIClient({ fetch: async () => json(snapshot.responses['/health']) })
  await client.initialize()
  assert.equal(client.getStatus().mode, 'live')
  assert.equal(client.getStatus().snapshotExportedAt, snapshot.exportedAt)
})
