import { test } from 'node:test'
import assert from 'node:assert/strict'
import { citiesToGeoJSON } from '../src/data/cities.js'

test('converts city records to GeoJSON points, preserving size and coordinate order', () => {
  assert.deepEqual(citiesToGeoJSON([{ name: 'Rome', description: 'An ancient city.', founded: '800 BCE - 701 BCE', lat: 41.9028, long: 12.4964, size: 5 }]), {
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      properties: { name: 'Rome', description: 'An ancient city.', founded: '800 BCE - 701 BCE', size: 5 },
      geometry: { type: 'Point', coordinates: [12.4964, 41.9028] },
    }],
  })
})

test('preserves null for an unknown founding date', () => {
  const [feature] = citiesToGeoJSON([{ name: 'Damascus', description: 'An ancient city.', founded: null, lat: 33.5, long: 36.3, size: 1 }]).features
  assert.equal(feature.properties.founded, null)
})

test('rejects invalid names, coordinates and marker sizes', () => {
  const city = { name: 'Rome', description: 'An ancient city.', founded: '800 BCE - 701 BCE', lat: 41.9028, long: 12.4964, size: 1 }
  for (const invalid of [
    { ...city, name: ' ' },
    { ...city, description: '' },
    { ...city, description: undefined },
    { ...city, founded: '' },
    { ...city, founded: ' ' },
    { ...city, founded: undefined },
    { ...city, long: 181 },
    { ...city, lat: -91 },
    { ...city, lat: undefined },
    { ...city, long: undefined },
    { ...city, size: 0 },
    { ...city, size: 6 },
    { ...city, size: 1.5 },
  ]) {
    assert.throws(() => citiesToGeoJSON([invalid]), /Invalid city at index 0/)
  }
})
