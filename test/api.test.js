import { test } from 'node:test'
import assert from 'node:assert/strict'
import { API, createAPI } from '../src/data/api.js'

test('exposes URLs for all implemented server routes', () => {
  assert.equal(API.baseUrl, 'http://localhost:3000')
  assert.equal(API.apiUrl, 'http://localhost:3000/api')
  assert.equal(API.rootUrl, 'http://localhost:3000/')
  assert.equal(API.healthUrl, 'http://localhost:3000/health')
  assert.equal(API.testUrl, 'http://localhost:3000/api/test')
  assert.equal(API.contextsUrl, 'http://localhost:3000/api/contexts')
  assert.equal(API.nodeTypesUrl, 'http://localhost:3000/api/node-types')
  assert.equal(API.viewInstances('context-id', 'view-id'), 'http://localhost:3000/api/contexts/context-id/views/view-id/instances')
})

test('uses a configured base URL and encodes path parameters', () => {
  const api = createAPI('https://example.com/backend/')
  assert.equal(api.baseUrl, 'https://example.com/backend')
  assert.equal(api.healthUrl, 'https://example.com/backend/health')
  assert.equal(api.contextsUrl, 'https://example.com/backend/api/contexts')
  assert.equal(api.nodeTypesUrl, 'https://example.com/backend/api/node-types')
  assert.equal(api.viewInstances('context/id', 'view ?'), 'https://example.com/backend/api/contexts/context%2Fid/views/view%20%3F/instances')
})
