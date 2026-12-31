import { test } from 'node:test'
import assert from 'node:assert/strict'
import { API } from '../src/data/api.js'
import { apiClient } from '../src/data/apiClient.js'
import { prepareNodeIcons } from '../src/data/nodeIconNames.js'
import { buildViewData, getInitialView, getOrderedViews, getViewInstances, prepareContext, visibleViewNodes } from '../src/data/viewInstances.js'
import { viewLayerStyle } from '../src/components/viewLayerStyle.js'

test('chooses the unique view with index 1', () => {
  const first = { id: 'first', index: 1 }
  assert.equal(getInitialView({ views: [{ id: 'later', index: 2 }, first] }), first)
  for (const views of [[], [{ id: 'later', index: 2 }], [first, { id: 'duplicate', index: 1 }], [{ index: 1 }]]) {
    assert.throws(() => getInitialView({ views }), /exactly one view with index 1/)
  }
})

test('orders views by index and places unindexed views last without mutating the context', () => {
  const views = [
    { id: 'later', index: 3 },
    { id: 'unindexed', index: null },
    { id: 'first', index: 1 },
    { id: 'also-unindexed', index: null },
    { id: 'middle', index: 2 },
  ]
  assert.deepEqual(getOrderedViews({ views }).map((view) => view.id), [
    'first', 'middle', 'later', 'unindexed', 'also-unindexed',
  ])
  assert.equal(views[0].id, 'later')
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
  const fetchMock = t.mock.method(apiClient, 'request', async () => new Response(JSON.stringify(response)))
  assert.deepEqual(await getViewInstances('context', 'view', signal), response)
  assert.deepEqual(fetchMock.mock.calls[0].arguments, [API.viewInstances('context', 'view'), { signal }])
  fetchMock.mock.mockImplementation(async () => new Response(null, { status: 500 }))
  await assert.rejects(getViewInstances('context', 'view'), /HTTP 500/)
  fetchMock.mock.mockImplementation(async () => new Response('{}'))
  await assert.rejects(getViewInstances('context', 'view'), /unexpected response/)
  fetchMock.mock.mockImplementation(async () => new Response(JSON.stringify({ ...response, direct_node_instance_ids: null })))
  await assert.rejects(getViewInstances('context', 'view'), /unexpected response/)
})

test('settlements use their custom URL icons instead of circle markers', () => {
  const url = 'https://example.s3.amazonaws.com/icons/settlement.svg'
  const data = buildViewData({
    layer_instances: [],
    direct_node_instance_ids: ['city'],
    node_instances: [{
      id: 'city', name: 'City',
      node: { lat: 1, long: 1, size: 2, node_type: { slug: 'town-city-settlement', icon_name: url } },
    }],
  })
  assert.equal(data.features[0].properties.icon, url)
})

test('direct nodes remain visible without layers and when their shared layer is hidden', () => {
  const data = buildViewData({
    layer_instances: [{ id: 'layer', name: 'Layer', node_instance_ids: ['shared', 'layer-only'] }],
    direct_node_instance_ids: ['direct', 'shared', 'missing'],
    node_instances: ['direct', 'shared', 'layer-only'].map((id) => ({
      id, name: id, node: { lat: 1, long: 1, size: 2 },
    })),
  })

  assert.deepEqual(data.unavailable, ['missing'])
  assert.deepEqual(visibleViewNodes(data, new Set()).features.map((feature) => feature.properties.node_instance_id), ['direct', 'shared'])
  assert.deepEqual(visibleViewNodes(data, new Set(['layer'])).features.map((feature) => feature.properties.node_instance_id), ['direct', 'shared', 'layer-only'])
  const noLayers = buildViewData({
    layer_instances: [], direct_node_instance_ids: ['direct'],
    node_instances: [{ id: 'direct', name: 'Direct', node: { lat: 1, long: 1, size: 2 } }],
  })
  assert.equal(visibleViewNodes(noLayers, new Set()).features.length, 1)
  assert.throws(() => buildViewData({ layer_instances: [], node_instances: [], direct_node_instance_ids: [null] }), /Invalid direct/)
})

test('layer sites include every returned linked instance, sorted by type and then name', () => {
  const data = buildViewData({
    layer_instances: [
      { id: 'a', name: 'A', node_instance_ids: ['castle-z', 'capital', 'bad-coordinates', 'castle-a', 'unknown', 'castle-a', 'absent'] },
      { id: 'b', name: 'B', node_instance_ids: ['capital'] },
    ],
    direct_node_instance_ids: ['direct'],
    node_instances: [
      { id: 'castle-z', name: 'Z Castle', node: { lat: 1, long: 1, size: 2, node_type: { id: 'castle', name: 'Castle', slug: 'castle', icon_name: 'castle' } } },
      { id: 'castle-a', name: 'A Castle', node: { lat: 1, long: 1, size: 2, node_type: { id: 'castle', name: 'Castle', slug: 'castle', icon_name: 'castle' } } },
      { id: 'capital', name: 'Capital', node: { lat: 1, long: 1, size: 2, node_type: { id: 'capital', name: 'Capital', slug: 'capital', icon_name: 'star' } } },
      { id: 'bad-coordinates', name: 'Unmappable', node: { node_type: { id: 'castle', name: 'Castle', slug: 'castle', icon_name: 'castle' } } },
      { id: 'unknown', name: 'Unknown', node: null },
      { id: 'direct', name: 'Direct', node: { lat: 1, long: 1, size: 2 } },
    ],
  })
  assert.deepEqual(data.entities[0].sites.map((site) => site.name), ['Capital', 'A Castle', 'Unmappable', 'Z Castle', 'Unknown'])
  assert.deepEqual(data.entities[1].sites.map((site) => site.name), ['Capital'])
  assert.equal(data.entities[0].sites[0].type.icon_name, 'star')
  assert.equal(data.entities[0].sites.at(-1).type.name, 'Uncategorized')
  assert.ok(data.unavailable.includes('Unmappable'))
  assert.ok(data.unavailable.includes('absent'))
  assert.ok(!data.entities[0].sites.some((site) => site.id === 'direct'))
})

test('labels distant domains but not the islands beside them', () => {
  const square = (x, y, side) => [[[x, y], [x + side, y], [x + side, y + side], [x, y + side], [x, y]]]
  const geojson = {
    type: 'Feature',
    properties: { source: 'Survey' },
    geometry: { type: 'MultiPolygon', coordinates: [square(1.1, 0, 0.1), square(0, 0, 1), square(5, 0, 0.5)] },
  }
  const { source, layers } = viewLayerStyle({ id: 'a', name: 'A', geojson, style: {} })

  assert.deepEqual(source.data.features.map((feature) => Boolean(feature.properties.unlabelled)), [true, false, false])
  assert.deepEqual(source.data.features.map((feature) => feature.geometry.coordinates), geojson.geometry.coordinates)
  assert.equal(source.attribution, 'Survey')
  assert.deepEqual(layers[2].filter, ['!', ['has', 'unlabelled']])
})

test('renders only linked nodes and keeps shared nodes visible until all their layers are hidden', () => {
  const geometry = { type: 'FeatureCollection', features: [] }
  const data = buildViewData({
    layer_instances: [
      { id: 'a', name: 'A', color: null, layer: { color: '#123456', geojson: geometry }, node_instance_ids: ['shared', 'missing'] },
      { id: 'b', name: 'B', color: '#abcdef', geojson: geometry, node_instance_ids: ['shared', 'other'] },
    ],
    node_instances: [
      { id: 'shared', name: 'Shared', description_long: 'Instance', node: { lat: 35, long: 135, size: 2, founded: '800 CE', node_type: { slug: 'capital', icon_name: 'castle' } } },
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
  assert.equal(layerStyle.layers[1].paint['line-opacity'], 0.8)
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
  assert.equal(data.features[1].properties.nodeDescriptionLong, 'Base')
  assert.equal(data.features[1].properties.description, '')
  assert.equal(data.features[0].properties.icon, 'castle')
  assert.equal(data.features[0].properties.node_type_slug, 'capital')
  assert.equal(data.features[1].properties.icon, '')
  assert.equal(data.features[1].properties.node_type_slug, null)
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

test('preserves base and instance descriptions separately and falls back to base image metadata when absent', () => {
  const base = {
    description_long: 'Base description',
    image_url: 'https://example.com/base.svg',
    image_caption: 'Base caption',
  }
  const { entities } = buildViewData({
    layer_instances: [
      { id: 'override', name: 'Override', node_instance_ids: [], layer: base, description_long: 'Instance description', image_url: 'https://example.com/instance.svg', image_caption: 'Instance caption' },
      { id: 'base', name: 'Base', node_instance_ids: [], layer: base, description_long: null, image_url: null },
      { id: 'empty', name: 'Empty', node_instance_ids: [], layer: base, description_long: '', image_url: '', image_caption: '' },
      { id: 'missing', name: 'Missing', node_instance_ids: [] },
    ],
    node_instances: [],
  })
  assert.deepEqual(entities.map(({ layerDescriptionLong, description_long, image_url, image_caption }) => ({ layerDescriptionLong, description_long, image_url, image_caption })), [
    { layerDescriptionLong: 'Base description', description_long: 'Instance description', image_url: 'https://example.com/instance.svg', image_caption: 'Instance caption' },
    { layerDescriptionLong: 'Base description', description_long: '', image_url: 'https://example.com/base.svg', image_caption: 'Base caption' },
    { layerDescriptionLong: 'Base description', description_long: '', image_url: '', image_caption: '' },
    { layerDescriptionLong: '', description_long: '', image_url: null, image_caption: '' },
  ])
})

test('layer label icons prefer the instance and fall back to the base layer', () => {
  const { entities } = buildViewData({
    layer_instances: [
      { id: 'override', name: 'Override', node_instance_ids: [], label_icon_url: '/instance.svg', layer: { label_icon_url: '/base.svg' } },
      { id: 'base', name: 'Base', node_instance_ids: [], label_icon_url: null, layer: { label_icon_url: '/base.svg' } },
      { id: 'missing', name: 'Missing', node_instance_ids: [] },
    ],
    node_instances: [],
  })
  assert.deepEqual(entities.map(({ label_icon_url }) => label_icon_url), ['/instance.svg', '/base.svg', null])
})

test('layer detail URLs prefer the instance and fall back to the base layer', () => {
  const { entities } = buildViewData({
    layer_instances: [
      { id: 'override', name: 'Override', node_instance_ids: [], detail_url: 'https://example.com/instance', layer: { detail_url: 'https://example.com/base' } },
      { id: 'base', name: 'Base', node_instance_ids: [], detail_url: null, layer: { detail_url: 'https://example.com/base' } },
      { id: 'missing', name: 'Missing', node_instance_ids: [] },
    ],
    node_instances: [],
  })
  assert.deepEqual(entities.map(({ detail_url }) => detail_url), ['https://example.com/instance', 'https://example.com/base', null])
})

test('preserves node and instance descriptions separately, including absent descriptions', () => {
  const descriptions = [
    ['General history', 'View-specific history'],
    ['General history', null],
    [null, 'View-specific history'],
    [undefined, undefined],
    ['General history', ''],
  ]
  const { features } = buildViewData({
    layer_instances: [{ id: 'layer', name: 'Layer', node_instance_ids: descriptions.map((_, i) => `node-${i}`) }],
    node_instances: descriptions.map(([base, instance], i) => ({
      id: `node-${i}`, name: `Node ${i}`, description_long: instance,
      node: { lat: 1, long: 1, size: 2, description_long: base },
    })),
  })
  assert.deepEqual(features.map(({ properties }) => [properties.nodeDescriptionLong, properties.description]), [
    ['General history', 'View-specific history'],
    ['General history', ''],
    ['', 'View-specific history'],
    ['', ''],
    ['General history', ''],
  ])
})

test('node images prefer the instance and fall back to the base node', () => {
  const { features } = buildViewData({
    layer_instances: [{ id: 'layer', name: 'Layer', node_instance_ids: ['override', 'base', 'missing'] }],
    node_instances: [
      { id: 'override', name: 'Override', image_url: '/instance.jpg', node: { lat: 1, long: 1, size: 2, image_url: '/base.jpg' } },
      { id: 'base', name: 'Base', image_url: null, node: { lat: 1, long: 1, size: 2, image_url: '/base.jpg' } },
      { id: 'missing', name: 'Missing', node: { lat: 1, long: 1, size: 2 } },
    ],
  })
  assert.deepEqual(features.map(({ properties }) => properties.image_url), ['/instance.jpg', '/base.jpg', null])
})

test('node detail URLs prefer the instance and fall back to the base node', () => {
  const { features } = buildViewData({
    layer_instances: [{ id: 'layer', name: 'Layer', node_instance_ids: ['override', 'base', 'missing'] }],
    node_instances: [
      { id: 'override', name: 'Override', detail_url: 'https://example.com/instance', node: { lat: 1, long: 1, size: 2, detail_url: 'https://example.com/base' } },
      { id: 'base', name: 'Base', node: { lat: 1, long: 1, size: 2, detail_url: 'https://example.com/base' } },
      { id: 'missing', name: 'Missing', node: { lat: 1, long: 1, size: 2 } },
    ],
  })
  assert.deepEqual(features.map(({ properties }) => properties.detail_url), ['https://example.com/instance', 'https://example.com/base', null])
})

test('layer label icons prefer instance URLs and preserve an explicit empty override', () => {
  const { entities } = buildViewData({
    layer_instances: [
      { id: 'override', name: 'Override', node_instance_ids: [], label_icon_url: '/instance.svg', layer: { label_icon_url: '/base.svg' } },
      { id: 'base', name: 'Base', node_instance_ids: [], label_icon_url: null, layer: { label_icon_url: '/base.svg' } },
      { id: 'empty', name: 'Empty', node_instance_ids: [], label_icon_url: '', layer: { label_icon_url: '/base.svg' } },
      { id: 'missing', name: 'Missing', node_instance_ids: [] },
    ],
    node_instances: [],
  })
  assert.deepEqual(entities.map((entity) => entity.label_icon_url), ['/instance.svg', '/base.svg', '', null])
})

test('uses circles for settlements and preserves icons for other node types', () => {
  const data = buildViewData({
    layer_instances: [{ id: 'layer', name: 'Layer', node_instance_ids: ['capital', 'town', 'fort', 'battle'] }],
    node_instances: [
      { id: 'capital', name: 'Capital', node: { lat: 1, long: 1, size: 2, node_type: { slug: 'capital', icon_name: 'building-2' } } },
      { id: 'town', name: 'Town', node: { lat: 2, long: 2, size: 2, node_type: { slug: 'town-city-settlement', icon_name: 'building-2' } } },
      { id: 'fort', name: 'Fort', node: { lat: 3, long: 3, size: 2, node_type: { slug: 'fortification', icon_name: 'castle' } } },
      { id: 'battle', name: 'Battle', node: { lat: 4, long: 4, size: 2, node_type: { slug: 'battle', icon_name: 'swords' } } },
    ],
  })
  const symbols = new Map([
    ['building-2', { id: 'building-2', children: [] }],
    ['castle', { id: 'castle', children: [] }],
    ['swords', { id: 'swords', children: [] }],
  ])
  assert.equal(Object.hasOwn(data.features[1].properties, 'icon'), false)
  assert.deepEqual(prepareNodeIcons(data.features.filter(({ properties }) => Object.hasOwn(properties, 'icon')), symbols).missing, [])
  assert.deepEqual(data.features.map(({ properties }) => [properties.node_type_slug, properties.icon]), [
    ['capital', 'node-icon-building-2'],
    ['town-city-settlement', undefined],
    ['fortification', 'node-icon-castle'],
    ['battle', 'node-icon-swords'],
  ])
})

test('preserves and escapes geometry source attribution', () => {
  const geojson = {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: { source: 'Source <example>' }, geometry: null }],
  }
  const data = buildViewData({ layer_instances: [{ id: 'x', name: 'X', node_instance_ids: [], geojson }], node_instances: [] })
  assert.equal(viewLayerStyle(data.entities[0]).source.attribution, 'Source &lt;example&gt;')
})
