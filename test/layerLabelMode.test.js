import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyLayerLabelMode } from '../src/components/layerLabelMode.js'
import { LayerToggleControl } from '../src/components/layerToggleControl.js'

function setup() {
  const layout = new Map()
  const images = new Map()
  return {
    layout, images,
    map: {
      getLayer: (id) => !id.includes('removed'),
      setLayoutProperty: (id, property, value) => layout.set(`${id}:${property}`, value),
      hasImage: (id) => images.has(id),
      addImage: (id, image, options) => images.set(id, { image, options }),
    },
  }
}

const entities = [
  { id: 'one', name: 'One', label_icon_url: '/one.svg' },
  { id: 'two', name: 'Two', label_icon_url: null },
]

test('icon mode hides all text, uses available icons, and text mode restores names without loading images', async () => {
  const { map, layout, images } = setup()
  const signal = new AbortController().signal
  const image = { width: 96, height: 48 }
  const failed = await applyLayerLabelMode(map, entities, 'icon', signal, async () => image)
  assert.deepEqual(failed, [])
  assert.equal(layout.get('historical-one-label:text-field'), '')
  assert.equal(layout.get('historical-two-label:text-field'), '')
  assert.equal(layout.get('historical-one-label:icon-image'), 'layer-label-icon:/one.svg')
  assert.ok(layout.get('historical-one-label:icon-size'))
  assert.equal(layout.get('historical-two-label:icon-image'), '')
  assert.deepEqual(images.get('layer-label-icon:/one.svg'), { image, options: { pixelRatio: 2 } })
  await applyLayerLabelMode(map, entities, 'text', signal, () => { throw new Error('Unexpected image request') })
  for (const entity of entities) {
    assert.equal(layout.get(`historical-${entity.id}-label:text-field`), entity.name)
    assert.equal(layout.get(`historical-${entity.id}-label:icon-image`), '')
  }
})

test('label changes preserve layer visibility and reuse registered images across mode changes', async () => {
  const { map, layout } = setup()
  const signal = new AbortController().signal
  let loads = 0
  layout.set('historical-one-label:visibility', 'none')
  const load = async () => { loads++; return { width: 96, height: 96 } }
  await applyLayerLabelMode(map, entities, 'icon', signal, load)
  await applyLayerLabelMode(map, entities, 'text', signal, load)
  await applyLayerLabelMode(map, entities, 'icon', signal, load)
  assert.equal(loads, 1)
  assert.equal(layout.get('historical-one-label:visibility'), 'none')
})

test('aborted icon requests cannot overwrite newer text mode or register obsolete images', async () => {
  const { map, layout, images } = setup()
  const controller = new AbortController()
  let finish
  const pending = applyLayerLabelMode(map, entities, 'icon', controller.signal, () => new Promise((resolve) => { finish = resolve }))
  controller.abort()
  await applyLayerLabelMode(map, entities, 'text', new AbortController().signal)
  finish({ width: 96, height: 96 })
  assert.deepEqual(await pending, [])
  assert.equal(images.size, 0)
  assert.equal(layout.get('historical-one-label:text-field'), 'One')
  assert.equal(layout.get('historical-one-label:icon-image'), '')
})

test('failed images are reported and do not fall back to text or block other icons', async (t) => {
  const { map, layout } = setup()
  const errors = t.mock.method(console, 'error', () => {})
  const failed = await applyLayerLabelMode(map, [
    ...entities, { id: 'three', name: 'Three', label_icon_url: '/three.svg' },
  ], 'icon', new AbortController().signal, async (url) => {
    if (url === '/one.svg') throw new Error('Image request failed')
    return { width: 96, height: 96 }
  })
  assert.deepEqual(failed, ['One'])
  assert.equal(errors.mock.calls.length, 1)
  assert.equal(layout.get('historical-one-label:text-field'), '')
  assert.equal(layout.get('historical-one-label:icon-image'), '')
  assert.equal(layout.get('historical-three-label:icon-image'), 'layer-label-icon:/three.svg')
})

test('the label mode toggle reports Text and Icon through the existing control', () => {
  const modes = []
  const control = new LayerToggleControl([], {
    initiallyVisible: false,
    onLabel: 'Layer Label Mode: Icon',
    offLabel: 'Layer Label Mode: Text',
    onAriaLabel: 'Layer Label Mode: Icon (switch to Text)',
    offAriaLabel: 'Layer Label Mode: Text (switch to Icon)',
    onVisibilityChange: (visible) => modes.push(visible ? 'icon' : 'text'),
  })
  const attributes = {}
  control._map = { getLayer: () => true }
  control._button = { setAttribute: (key, value) => { attributes[key] = value } }
  control._labelEl = { textContent: '' }
  control._updateButton()
  assert.equal(attributes['aria-label'], 'Layer Label Mode: Text (switch to Icon)')
  assert.equal(control._labelEl.textContent, 'Layer Label Mode: Text')
  control._onClick()
  assert.equal(attributes['aria-label'], 'Layer Label Mode: Icon (switch to Text)')
  assert.equal(control._labelEl.textContent, 'Layer Label Mode: Icon')
  control._onClick()
  assert.equal(control._labelEl.textContent, 'Layer Label Mode: Text')
  assert.deepEqual(modes, ['icon', 'text'])
})

test('controls without mode-specific labels retain their static tooltip', () => {
  const control = new LayerToggleControl([], { label: 'Toggle Modern Borders' })
  control._map = { getLayer: () => true }
  control._button = { setAttribute: () => {} }
  control._labelEl = { textContent: '' }
  control._updateButton()
  assert.equal(control._labelEl.textContent, 'Toggle Modern Borders')
  control._onClick()
  assert.equal(control._labelEl.textContent, 'Toggle Modern Borders')
})
