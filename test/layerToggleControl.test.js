import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LayerToggleControl } from '../src/components/layerToggleControl.js'

test('notifies visibility changes when the control is toggled', () => {
  const changes = []
  const control = new LayerToggleControl(['cities'], { onVisibilityChange: (visible) => changes.push(visible) })
  control._map = { getLayer: () => true, setLayoutProperty: () => {} }
  control._button = { setAttribute: () => {} }
  control._labelEl = { textContent: '' }
  control._onClick()
  control._onClick()
  assert.deepEqual(changes, [false, true])
})
