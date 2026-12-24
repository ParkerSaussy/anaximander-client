import { test } from 'node:test'
import assert from 'node:assert/strict'
import { focusLayer, layerBounds, layerFocusPadding } from '../src/components/layerFocus.js'

test('finds bounds across a complete multipart layer and chooses the clicked world copy', () => {
  const data = {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: [[[[130, 31], [135, 32], [130, 31]]], [[[138, 35], [141, 37], [138, 35]]]] } },
      { type: 'Feature', geometry: { type: 'GeometryCollection', geometries: [{ type: 'Point', coordinates: [128, 40] }] } },
      { type: 'Feature', geometry: null },
    ],
  }
  assert.deepEqual(layerBounds(data, 135), [[128, 31], [141, 40]])
  assert.deepEqual(layerBounds(data), [[128, 31], [141, 40]])
  assert.deepEqual(layerBounds(data, -225), [[-232, 31], [-219, 40]])
  assert.deepEqual(layerBounds({ type: 'MultiLineString', coordinates: [
    [[170, 1], [180, 2]], [[-180, 3], [-170, 4]],
  ] }, 175), [[170, 1], [190, 4]])
  assert.deepEqual(layerBounds({ type: 'LineString', coordinates: [[-179, 1], [179, 2]] }, 0),
    [[-179, 1], [179, 2]])
  assert.throws(() => layerBounds({ type: 'FeatureCollection', features: [] }), /no boundary coordinates/)
  assert.throws(() => layerBounds({ type: 'Point', coordinates: [1, NaN] }), /Invalid layer coordinates/)
})

test('uses the largest unobstructed map rectangle and reports when none is usable', () => {
  const map = { left: 100, top: 60, width: 1000, height: 700 }
  const expanded = { left: 116, top: 76, right: 596, bottom: 744 }
  const collapsed = { left: 116, top: 76, right: 596, bottom: 150 }
  assert.deepEqual(layerFocusPadding(map, expanded), { left: 520, top: 24, right: 24, bottom: 24 })
  assert.deepEqual(layerFocusPadding(map, collapsed), { left: 24, top: 114, right: 24, bottom: 24 })
  assert.deepEqual(layerFocusPadding(map, null), { left: 24, top: 24, right: 24, bottom: 24 })
  assert.deepEqual(layerFocusPadding(map, { left: 1101, top: 60, right: 1200, bottom: 760 }),
    { left: 24, top: 24, right: 24, bottom: 24 })
  assert.throws(() => layerFocusPadding(
    { left: 0, top: 0, width: 300, height: 500 },
    { left: 0, top: 0, right: 300, bottom: 500 },
  ), /Collapse the context panel/)
})

test('captures the camera before a smooth focus without changing persistent map padding', () => {
  const calls = []
  const map = {
    getContainer: () => ({ getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 700 }) }),
    getCenter: () => ({ lng: 135, lat: 35 }),
    getZoom: () => 5,
    getMinZoom: () => 0,
    getMaxZoom: () => 22,
    getBearing: () => 12,
    getPitch: () => 20,
    getRoll: () => 3,
    cameraForBounds: (...args) => { calls.push(['bounds', ...args]); return { center: [136, 36], zoom: 7, bearing: 12 } },
    easeTo: (options) => { calls.push(['ease', options]) },
  }
  const entity = { geojson: { type: 'MultiPoint', coordinates: [[130, 30], [140, 40]] } }
  const panel = { hidden: false, getBoundingClientRect: () => ({ left: 16, top: 16, right: 496, bottom: 684 }) }
  assert.deepEqual(focusLayer(map, entity, panel, 135), {
    center: [135, 35], zoom: 5, bearing: 12, pitch: 20, roll: 3,
  })
  assert.deepEqual(calls, [
    ['bounds', [[130, 30], [140, 40]], { padding: { left: 520, top: 24, right: 24, bottom: 24 }, bearing: 12, maxZoom: 14 }],
    ['ease', { center: [136, 36], zoom: 7, bearing: 12, pitch: 0, roll: 0, duration: 900 }],
  ])
  map.cameraForBounds = () => undefined
  assert.throws(() => focusLayer(map, entity, panel), /cannot be fitted/)
  map.cameraForBounds = () => ({ zoom: -1 })
  assert.throws(() => focusLayer(map, entity, panel), /cannot be fitted/)
  assert.equal(calls.length, 2)
})
