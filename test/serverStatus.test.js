import { test } from 'node:test'
import assert from 'node:assert/strict'
import { API } from '../src/data/api.js'
import { checkServerStatus } from '../src/data/serverStatus.js'

test('checks the API test route and passes the abort signal', async (t) => {
  const signal = new AbortController().signal
  const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
    new Response(JSON.stringify({ status: 'ok' }), { status: 200 }),
  )

  await checkServerStatus(signal)
  assert.equal(fetchMock.mock.callCount(), 1)
  assert.deepEqual(fetchMock.mock.calls[0].arguments, [API.testUrl, { signal }])
})

test('reports HTTP errors and unexpected server responses', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 503 }))
  await assert.rejects(checkServerStatus(), /HTTP 503/)

  fetchMock.mock.mockImplementation(async () =>
    new Response(JSON.stringify({ status: 'error' }), { status: 200 }),
  )
  await assert.rejects(checkServerStatus(), /unexpected response/)
})
