import { test } from 'node:test'
import assert from 'node:assert/strict'
import { API } from '../src/data/api.js'
import { apiClient } from '../src/data/apiClient.js'
import { BUNDLED_SETTLEMENT_TYPE, getNodeTypes, isNodeTypeVisible, nodeTypeFilter, UNCATEGORIZED_NODE_TYPE } from '../src/data/nodeTypes.js'

const types = [
  { id: 'town', name: 'Settlement', slug: 'town-city-settlement', icon_name: 'building-2' },
  { id: 'fort', name: 'Fortification', slug: 'fortification', icon_name: 'castle' },
]

test('loads and validates node types from the API', async (t) => {
  const signal = new AbortController().signal
  const fetchMock = t.mock.method(apiClient, 'request', async () => new Response(JSON.stringify({ node_types: types })))
  assert.deepEqual(await getNodeTypes(signal), types)
  assert.deepEqual(fetchMock.mock.calls[0].arguments, [API.nodeTypesUrl, { signal }])
  fetchMock.mock.mockImplementation(async () => new Response(JSON.stringify({ node_types: [] })))
  assert.deepEqual(await getNodeTypes(), [])
  fetchMock.mock.mockImplementation(async () => new Response(null, { status: 503 }))
  await assert.rejects(getNodeTypes(), /HTTP 503/)
  for (const body of [
    {}, { node_types: [null] }, { node_types: [{ ...types[0], id: '' }] },
    { node_types: [types[0], types[0]] }, { node_types: [{ ...types[0], icon_name: 5 }] },
  ]) {
    fetchMock.mock.mockImplementation(async () => new Response(JSON.stringify(body)))
    await assert.rejects(getNodeTypes(), /unexpected response/)
  }
})

function evaluate(expression, properties) {
  if (!Array.isArray(expression)) return expression
  const [op, ...args] = expression
  if (op === 'literal') return args[0]
  if (op === 'get') return properties[args[0]]
  if (op === 'coalesce') return args.map((item) => evaluate(item, properties)).find((value) => value != null)
  if (op === 'in') return evaluate(args[1], properties).includes(evaluate(args[0], properties))
  if (op === '!') return !evaluate(args[0], properties)
  if (op === 'any') return args.some((item) => evaluate(item, properties))
  throw new Error(`Unexpected operator: ${op}`)
}

test('filters known, bundled, and uncategorized nodes independently', () => {
  const values = ['town', 'fort', BUNDLED_SETTLEMENT_TYPE, null, 'unknown']
  const results = (selected) => {
    const filter = nodeTypeFilter(types, new Set(selected))
    return values.map((id) => evaluate(filter, { node_type_id: id }))
  }
  assert.deepEqual(results(['town', 'fort', UNCATEGORIZED_NODE_TYPE]), [true, true, true, true, true])
  assert.deepEqual(results(['town']), [true, false, true, false, false])
  assert.deepEqual(results(['fort', UNCATEGORIZED_NODE_TYPE]), [false, true, false, true, true])
  assert.deepEqual(results([]), [false, false, false, false, false])
  assert.equal(evaluate(nodeTypeFilter([], new Set([UNCATEGORIZED_NODE_TYPE])), { node_type_id: BUNDLED_SETTLEMENT_TYPE }), true)
})

test('site hover visibility matches the map node-type filter', () => {
  for (const available of [types, []]) {
    for (const chosen of [[], ['town'], ['fort', UNCATEGORIZED_NODE_TYPE], ['town', 'fort', UNCATEGORIZED_NODE_TYPE]]) {
      const selected = new Set(chosen)
      const filter = nodeTypeFilter(available, selected)
      for (const id of ['town', 'fort', BUNDLED_SETTLEMENT_TYPE, null, 'unknown']) {
        assert.equal(isNodeTypeVisible(id, available, selected), evaluate(filter, { node_type_id: id }))
      }
    }
  }
})
