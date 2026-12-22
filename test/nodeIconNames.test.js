import { test } from 'node:test'
import assert from 'node:assert/strict'
import { prepareNodeIcons } from '../src/data/nodeIconNames.js'
import { registerNodeIcons } from '../src/components/nodeIcons.js'

test('does not request icons or report missing icons for circle markers', async () => {
  const features = [{ properties: { name: 'Settlement', node_type_slug: 'town-city-settlement' } }]
  assert.deepEqual(await registerNodeIcons({}, features, new AbortController().signal), [])
  assert.equal(Object.hasOwn(features[0].properties, 'icon'), false)
})

test('resolves Lucide aliases and reports missing or unknown icons', () => {
  const building = { id: 'building-complex', children: [] }
  const pin = { id: 'map-pin', children: [] }
  const symbols = new Map([
    ['building-complex', building],
    ['building-2', { id: 'building-2', children: [{ localName: 'use', getAttribute: () => '#building-complex' }] }],
    ['map-pin', pin],
  ])
  const features = [
    { properties: { name: 'City', icon: 'building-2' } },
    { properties: { name: 'Untyped', icon: '' } },
    { properties: { name: 'Unknown', icon: 'missing' } },
  ]
  const result = prepareNodeIcons(features, symbols)
  assert.deepEqual(result.missing, ['Untyped', 'Unknown'])
  assert.deepEqual(features.map((feature) => feature.properties.icon), ['node-icon-building-2', 'node-icon-map-pin', 'node-icon-map-pin'])
  assert.equal(result.icons.get('node-icon-building-2'), building)
  assert.equal(result.icons.get('node-icon-map-pin'), pin)
})
