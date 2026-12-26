import { test } from 'node:test'
import assert from 'node:assert/strict'
import { installBundledMapData } from '../src/components/bundledMapData.js'
import { BUNDLED_SETTLEMENT_TYPE } from '../src/data/nodeTypes.js'

test('installs and removes bundled overlays and independently identifiable cities', () => {
  const layers = new Map()
  const sources = new Map()
  let cityData
  sources.set('cities', { setData: (data) => { cityData = data } })
  const map = {
    addSource: (id, source) => sources.set(id, source),
    getSource: (id) => sources.get(id),
    removeSource: (id) => sources.delete(id),
    addLayer: (layer, before) => { assert.equal(before, 'country-boundaries'); layers.set(layer.id, layer) },
    getLayer: (id) => layers.get(id),
    removeLayer: (id) => layers.delete(id),
  }
  const entities = [{
    id: 'legacy',
    name: 'Legacy',
    yearLabel: '100 CE',
    file: '/legacy.geojson',
    initiallyVisible: false,
    style: { fillColor: '#112233', fillOpacity: 0.5, lineColor: '#112233', lineWidth: 2, textColor: '#112233' },
    source: { name: 'Source', url: '', license: 'CC0' },
  }]
  const city = { name: 'City', description: 'A place', founded: null, lat: 1, long: 2, size: 2 }

  const remove = installBundledMapData(map, entities, [city, { ...city, name: 'Other' }])
  assert.equal(sources.get('historical-legacy').data, '/legacy.geojson')
  assert.match(sources.get('historical-legacy').attribution, /Source/)
  assert.equal(layers.get('historical-legacy-fill').layout.visibility, 'none')
  assert.equal(layers.get('historical-legacy-line').paint['line-opacity'], 0.8)
  assert.deepEqual(cityData.features.map((feature) => feature.id), [0, 1])
  assert.equal(cityData.features[0].properties.node_type_id, BUNDLED_SETTLEMENT_TYPE)
  assert.deepEqual(cityData.features[0].geometry.coordinates, [2, 1])

  remove()
  assert.equal(sources.has('historical-legacy'), false)
  assert.equal(layers.size, 0)
  assert.deepEqual(cityData.features, [])
  assert.equal(sources.has('cities'), true)
})
