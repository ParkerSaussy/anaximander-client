import { test } from 'node:test'
import assert from 'node:assert/strict'
import { API } from '../src/data/api.js'
import { getContexts } from '../src/data/contexts.js'

test('loads contexts from the API and forwards the abort signal', async (t) => {
  const signal = new AbortController().signal
  const contexts = [{ id: 'one', name: 'First', views: [] }, { id: 'two', name: 'Second', views: [] }]
  const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
    new Response(JSON.stringify({ contexts }), { status: 200 }),
  )

  assert.deepEqual(await getContexts(signal), contexts)
  assert.deepEqual(fetchMock.mock.calls[0].arguments, [API.contextsUrl, { signal }])
})

test('accepts an empty context list and rejects unsuccessful or malformed responses', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
    new Response(JSON.stringify({ contexts: [] }), { status: 200 }),
  )
  assert.deepEqual(await getContexts(), [])
  fetchMock.mock.mockImplementation(async () => new Response(null, { status: 503 }))
  await assert.rejects(getContexts(), /HTTP 503/)
  for (const body of [{}, { contexts: [null] }, { contexts: [{ id: '', name: 'Name' }] }, { contexts: [{ id: 'id', name: '' }] }]) {
    fetchMock.mock.mockImplementation(async () => new Response(JSON.stringify(body), { status: 200 }))
    await assert.rejects(getContexts(), /unexpected response/)
  }
})
