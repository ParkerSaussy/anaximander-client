import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isImageIcon, prepareNodeIcons } from '../src/data/nodeIconNames.js'
import { createNodeTypeIcons, registerNodeIcons } from '../src/components/nodeIcons.js'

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

test('URL icons keep distinct image IDs and do not fall back to Lucide', () => {
  const url = 'https://example.s3.amazonaws.com/icons/castle.svg'
  assert.equal(isImageIcon(url), true)
  for (const value of ['castle', '/castle.svg', 'javascript:alert(1)', 'data:image/svg+xml,test', null]) {
    assert.equal(isImageIcon(value), false)
  }
  const features = [url, url, `${url}?version=2`].map((icon) => ({ properties: { name: 'Castle', icon } }))
  const result = prepareNodeIcons(features, new Map())
  assert.deepEqual(result.missing, [])
  assert.equal(result.icons.size, 2)
  assert.equal(features[0].properties.icon, features[1].properties.icon)
  assert.notEqual(features[0].properties.icon, features[2].properties.icon)
  assert.equal(result.icons.get(features[0].properties.icon), url)
})

function mockImages(fail = false) {
  const loaded = []
  globalThis.Image = class {
    constructor() {
      this.naturalWidth = 48
      this.naturalHeight = 24
    }
    set src(value) {
      this.url = value
      loaded.push(this)
      queueMicrotask(() => fail ? this.onerror?.() : this.onload?.())
    }
    setAttribute(name, value) { this[name] = value }
  }
  return loaded
}

test('type menus use URL images even for settlement types and report failures', async (t) => {
  const previous = globalThis.Image
  globalThis.Image = function () {}
  t.after(() => { globalThis.Image = previous })
  const loaded = mockImages()
  const url = 'https://example.s3.amazonaws.com/icons/city.png'
  const result = await createNodeTypeIcons([{ id: 'city', slug: 'town-city-settlement', icon_name: url }])
  assert.deepEqual(result.missing, [])
  assert.equal(result.icons.get('city'), loaded[0])
  assert.equal(loaded[0].url, url)
  assert.equal(loaded[0].crossOrigin, 'anonymous')
  assert.equal(loaded[0].alt, '')
  assert.equal(loaded[0]['aria-hidden'], 'true')
  mockImages(true)
  await assert.rejects(createNodeTypeIcons([{ id: 'city', icon_name: url }]), /Unable to load node icon.*CORS/)
})

test('map URL icons preserve aspect ratio and register hover and capital halos', async (t) => {
  const previous = { Image: globalThis.Image, document: globalThis.document }
  globalThis.Image = function () {}
  t.after(() => { Object.assign(globalThis, previous) })
  const loaded = mockImages()
  globalThis.document = {
    createElement() {
      const calls = []
      const context = {
        drawImage(...args) { calls.push(args.slice(1)) },
        fillRect() {},
        getImageData(x, y, width, height) { return { width, height, calls, color: this.fillStyle } },
      }
      return { getContext: () => context }
    },
  }
  const images = new Map()
  const map = { hasImage: (id) => images.has(id), addImage: (id, pixels) => images.set(id, pixels) }
  const url = 'https://example.s3.amazonaws.com/icons/site.svg'
  const features = ['capital', 'castle'].map((node_type_slug) => ({
    properties: { name: 'Site', node_type_slug, icon: url },
  }))
  assert.deepEqual(await registerNodeIcons(map, features, new AbortController().signal), [])
  assert.equal(loaded.length, 1)
  const id = features[0].properties.icon
  assert.deepEqual(images.get(id).calls, [[0, 24, 96, 48]])
  assert.equal(images.get(`${id}-halo`).color, '#ffffff')
  assert.equal(images.get(`hover-halo-${id}`).width, 112)
  assert.equal(images.get(`capital-halo-${id}`).color, '#f4ff00')
  const repeated = ['capital', 'castle'].map((node_type_slug) => ({
    properties: { name: 'Site', node_type_slug, icon: url },
  }))
  await registerNodeIcons(map, repeated, new AbortController().signal)
  assert.equal(loaded.length, 1)

  const controller = new AbortController()
  controller.abort()
  await assert.rejects(registerNodeIcons(map, [{
    properties: { name: 'Site', icon: `${url}?another=1` },
  }], controller.signal), { name: 'AbortError' })
})
