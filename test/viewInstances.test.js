import { test } from 'node:test'
import assert from 'node:assert/strict'
import { API } from '../src/data/api.js'
import { buildViewData, getInitialView, getViewInstances, prepareContext, visibleViewNodes } from '../src/data/viewInstances.js'
import { viewLayerStyle } from '../src/components/viewLayerStyle.js'

test('chooses the unique view with index 1', () => {
  const first = { id: 'first', index: 1 }
  assert.equal(getInitialView({ views: [{ id: 'later', index: 2 }, first] }), first)
  for (const views of [[], [{ id: 'later', index: 2 }], [first, { id: 'duplicate', index: 1 }], [{ index: 1 }]]) {
    assert.throws(() => getInitialView({ views }), /exactly one view with index 1/)
  }
})

test('prepares context camera in longitude-latitude order and reports invalid fields', () => {
  const view = { id: 'first', index: 1 }
  assert.deepEqual(prepareContext({ center_lat: 38, center_lng: 137, zoom: 5.2, views: [view] }), {
    camera: { center: [137, 38], zoom: 5.2 }, view, warnings: [],
  })
  assert.deepEqual(prepareContext({ center_lat: null, center_lng: 137, views: [] }), {
    camera: null, view: null,
    warnings: ['This context has no valid map center.', 'This context must have exactly one view with index 1.'],
  })
  assert.deepEqual(prepareContext({ center_lat: 0, center_lng: 0, zoom: -1, views: [view] }).warnings, ['This context has an invalid zoom level.'])
})

test('fetches view instances for the selected context and view', async (t) => {
  const signal = new AbortController().signal
  const response = { layer_instances: [], node_instances: [] }
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify(response)))
  assert.deepEqual(await getViewInstances('context', 'view', signal), response)
  assert.deepEqual(fetchMock.mock.calls[0].arguments, [API.viewInstances('context', 'view'), { signal }])
  fetchMock.mock.mockImplementation(async () => new Response(null, { status: 500 }))
  await assert.rejects(getViewInstances('context', 'view'), /HTTP 500/)
  fetchMock.mock.mockImplementation(async () => new Response('{}'))
  await assert.rejects(getViewInstances('context', 'view'), /unexpected response/)
})

test('renders only linked nodes and keeps shared nodes visible until all their layers are hidden', () => {
  const geometry = { type: 'FeatureCollection', features: [] }
  const data = buildViewData({
    layer_instances: [
      { id: 'a', name: 'A', color: null, layer: { color: '#123456', geojson: geometry }, node_instance_ids: ['shared', 'missing'] },
      { id: 'b', name: 'B', color: '#abcdef', geojson: geometry, node_instance_ids: ['shared', 'other'] },
    ],
    node_instances: [
      { id: 'shared', name: 'Shared', description_long: 'Instance', node: { lat: 35, long: 135, size: 2, founded: '800 CE', node_type: { icon_name: 'castle' } } },
      { id: 'other', name: 'Other', node: { lat: 36, long: 136, size: 1, description_long: 'Base' } },
      { id: 'missing', name: 'Missing', node: null },
      { id: 'unlinked', name: 'Unlinked', node: { lat: 0, long: 0, size: 1 } },
    ],
  })
  assert.equal(data.entities[0].geojson, geometry)
  assert.deepEqual(data.withoutGeometry, [])
  assert.equal(data.entities[0].style.fillColor, '#123456')
  const layerStyle = viewLayerStyle(data.entities[0])
  assert.equal(layerStyle.source.data, geometry)
  assert.deepEqual(layerStyle.layers.map((layer) => layer.id), ['historical-a-fill', 'historical-a-line', 'historical-a-label'])
  assert.equal(layerStyle.layers[0].paint['fill-color'], '#123456')
  assert.equal(layerStyle.layers[2].layout['text-field'], 'A')
  for (const [entity, color] of [[data.entities[0], '#123456'], [data.entities[1], '#abcdef']]) {
    const [fill, line, label] = viewLayerStyle(entity).layers
    assert.equal(fill.paint['fill-color'], color)
    assert.equal(line.paint['line-color'], color)
    assert.equal(label.paint['text-color'], '#1a1a1a')
  }
  assert.deepEqual(data.unavailable, ['Missing'])
  assert.deepEqual(data.features.map((feature) => feature.id), [0, 1])
  assert.deepEqual(data.features.map((feature) => feature.properties.node_instance_id), ['shared', 'other'])
  assert.deepEqual(data.features[0].geometry.coordinates, [135, 35])
  assert.equal(data.features[1].properties.description, 'Base')
  assert.equal(data.features[0].properties.icon, 'castle')
  assert.equal(data.features[1].properties.icon, '')
  assert.deepEqual(visibleViewNodes(data, new Set(['a'])).features.map((feature) => feature.properties.node_instance_id), ['shared'])
  assert.deepEqual(visibleViewNodes(data, new Set(['b'])).features.map((feature) => feature.properties.node_instance_id), ['shared', 'other'])
  assert.deepEqual(visibleViewNodes(data, new Set()).features, [])
})

test('rejects invalid layer data and reports missing linked nodes', () => {
  assert.throws(() => buildViewData({ layer_instances: [{ id: 'x', name: 'X', node_instance_ids: [], color: 'bad' }], node_instances: [] }), /Invalid color/)
  assert.throws(() => buildViewData({ layer_instances: [{ id: 'x', name: 'X', node_instance_ids: [], geojson: {} }], node_instances: [] }), /Invalid geometry/)
  assert.throws(() => buildViewData({ layer_instances: [{ id: 'x', name: 'X', node_instance_ids: [], geojson: { type: 'FeatureCollection' } }], node_instances: [] }), /Invalid geometry/)
  const missing = buildViewData({ layer_instances: [{ id: 'x', name: 'X', node_instance_ids: ['absent'] }], node_instances: [] })
  assert.deepEqual(missing.unavailable, ['absent'])
  assert.deepEqual(missing.withoutGeometry, ['X'])
})

test('preserves and escapes geometry source attribution', () => {
  const geojson = {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: { source: 'Source <example>' }, geometry: null }],
  }
  const data = buildViewData({ layer_instances: [{ id: 'x', name: 'X', node_instance_ids: [], geojson }], node_instances: [] })
  assert.equal(viewLayerStyle(data.entities[0]).source.attribution, 'Source &lt;example&gt;')
})
