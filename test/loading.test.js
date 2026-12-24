import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isLoading, subscribeToLoading } from '../src/data/loading.js'
import { getContexts } from '../src/data/contexts.js'
import { getViewInstances } from '../src/data/viewInstances.js'
import { apiClient } from '../src/data/apiClient.js'

test('keeps loading until overlapping API requests and response bodies finish, including failures', async (t) => {
  const changes = []
  const unsubscribe = subscribeToLoading(() => changes.push(isLoading()))
  let resolveContexts
  let rejectView
  let resolveBody
  const contextResponse = new Promise((resolve) => { resolveContexts = resolve })
  const viewResponse = new Promise((resolve, reject) => { rejectView = reject })
  const body = new Promise((resolve) => { resolveBody = resolve })
  t.mock.method(apiClient, 'request', (url) => url.includes('/views/') ? viewResponse : contextResponse)

  const contexts = getContexts()
  const view = getViewInstances('context', 'view')
  assert.equal(isLoading(), true)
  resolveContexts({ ok: true, json: () => body })
  await Promise.resolve()
  rejectView(new Error('Request aborted'))
  await assert.rejects(view, /Request aborted/)
  assert.equal(isLoading(), true)
  resolveBody({ contexts: [] })
  assert.deepEqual(await contexts, [])
  assert.equal(isLoading(), false)
  assert.deepEqual(changes, [true, false])
  unsubscribe()
})
