import { test } from 'node:test'
import assert from 'node:assert/strict'
import { API } from '../src/data/api.js'
import { apiClient } from '../src/data/apiClient.js'
import { getContexts } from '../src/data/contexts.js'

test('loads contexts from the API and forwards the abort signal', async (t) => {
  const signal = new AbortController().signal
  const contexts = [
    { id: 'one', name: 'First', description_long: 'Description', time_range: '100-200', views: [
      { id: 'view', name: 'View', index: null, timeframe: '1467 AD', description_long: 'First view' },
      { id: 'second', name: 'Second view', index: 1, timeframe: null, description_long: null },
    ] },
    { id: 'two', name: 'Second', description_long: null, views: [] },
  ]
  const fetchMock = t.mock.method(apiClient, 'request', async () =>
    new Response(JSON.stringify({ contexts }), { status: 200 }),
  )

  assert.deepEqual(await getContexts(signal), contexts)
  assert.deepEqual(fetchMock.mock.calls[0].arguments, [API.contextsUrl, { signal }])
})

test('accepts an empty context list and rejects unsuccessful or malformed responses', async (t) => {
  const fetchMock = t.mock.method(apiClient, 'request', async () =>
    new Response(JSON.stringify({ contexts: [] }), { status: 200 }),
  )
  assert.deepEqual(await getContexts(), [])
  fetchMock.mock.mockImplementation(async () => new Response(null, { status: 503 }))
  await assert.rejects(getContexts(), /HTTP 503/)
  for (const body of [
    {}, { contexts: [null] }, { contexts: [{ id: '', name: 'Name', views: [] }] },
    { contexts: [{ id: 'id', name: '', views: [] }] },
    { contexts: [{ id: 'id', name: 'Name' }] },
    { contexts: [{ id: 'id', name: 'Name', description_long: {}, views: [] }] },
    { contexts: [{ id: 'id', name: 'Name', views: [{ id: 'view', name: 'View', index: '1' }] }] },
    { contexts: [{ id: 'id', name: 'Name', views: [{ id: 'view', name: 'View', timeframe: 1467 }] }] },
    { contexts: [{ id: 'id', name: 'Name', views: [{ id: 'view', name: 'View', description_long: {} }] }] },
    { contexts: [{ id: 'id', name: 'Name', views: [{ id: 'view', name: 'View' }, { id: 'view', name: 'Duplicate' }] }] },
    { contexts: [{ id: 'id', name: 'Name', views: [{ id: 'view', name: '' }] }] },
  ]) {
    fetchMock.mock.mockImplementation(async () => new Response(JSON.stringify(body), { status: 200 }))
    await assert.rejects(getContexts(), /unexpected response/)
  }
})
