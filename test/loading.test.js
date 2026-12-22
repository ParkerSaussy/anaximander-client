import { test } from 'node:test'
import assert from 'node:assert/strict'
import { beginLoading, isLoading, subscribeToLoading } from '../src/data/loading.js'
import { getContexts } from '../src/data/contexts.js'
import { getViewInstances } from '../src/data/viewInstances.js'
import { trackMapLoading } from '../src/components/mapLoading.js'

test('keeps loading until overlapping API requests and response bodies finish, including failures', async (t) => {
  const changes = []
  const unsubscribe = subscribeToLoading(() => changes.push(isLoading()))
  let resolveContexts
  let rejectView
  let resolveBody
  const contextResponse = new Promise((resolve) => { resolveContexts = resolve })
  const viewResponse = new Promise((resolve, reject) => { rejectView = reject })
  const body = new Promise((resolve) => { resolveBody = resolve })
  t.mock.method(globalThis, 'fetch', (url) => url.includes('/views/') ? viewResponse : contextResponse)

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

test('tracks map loads through idle and releases only its own load on cleanup', (t) => {
  const handlers = new Map()
  const map = {
    on: (event, handler) => handlers.set(event, handler),
    off: (event, handler) => { if (handlers.get(event) === handler) handlers.delete(event) },
    triggerRepaint: () => { repaints += 1 },
  }
  let repaints = 0
  const otherFinish = beginLoading()
  const stop = trackMapLoading(map)
  handlers.get('idle')()
  assert.equal(isLoading(), true)
  otherFinish()
  assert.equal(isLoading(), false)
  handlers.get('dataloading')()
  handlers.get('dataloading')()
  assert.equal(isLoading(), true)
  const error = new Error('Source failed')
  const log = t.mock.method(console, 'error', () => {})
  handlers.get('error')({ error })
  assert.equal(repaints, 1)
  assert.deepEqual(log.mock.calls[0].arguments, ['Unable to load map data:', error])
  assert.equal(isLoading(), true)
  handlers.get('idle')()
  assert.equal(isLoading(), false)
  handlers.get('dataloading')()
  stop()
  stop()
  assert.equal(isLoading(), false)
  assert.equal(handlers.size, 0)
})
