import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fitNodePopupInView } from '../src/components/nodePopupViewport.js'

function setup(rect, { mapRect = { left: 0, top: 60, right: 1000, bottom: 700 }, reducedMotion = false } = {}) {
  const pans = []
  const properties = {}
  const element = {
    style: { setProperty: (name, value) => { properties[name] = value } },
    getBoundingClientRect: () => rect,
  }
  const map = {
    getContainer: () => ({
      ownerDocument: { defaultView: {
        innerWidth: 1000, innerHeight: 700,
        matchMedia: () => ({ matches: reducedMotion }),
      } },
      getBoundingClientRect: () => mapRect,
    }),
    panBy: (...args) => pans.push(args),
  }
  const location = [135, 35]
  const popup = {
    getElement: () => element,
    getLngLat: () => location,
    setLngLat(value) {
      assert.equal(value, location)
      assert.ok(element.style.width)
      assert.ok(properties['--city-popup-max-height'])
    },
  }
  return { map, popup, pans, element, properties }
}

test('pans only enough to fit a popup above the map edge and inside either horizontal edge', () => {
  for (const [rect, expected] of [
    [{ left: -20, right: 340, top: 20, bottom: 300 }, [-37, -57]],
    [{ left: 700, right: 1060, top: 450, bottom: 750 }, [77, 67]],
  ]) {
    const { map, popup, pans } = setup(rect)
    fitNodePopupInView(map, popup)
    assert.deepEqual(pans, [[expected, { duration: 500 }]])
  }
})

test('does not move the camera when the popup already fits', () => {
  const { map, popup, pans, element, properties } = setup({ left: 300, right: 660, top: 100, bottom: 600 })
  fitNodePopupInView(map, popup)
  assert.deepEqual(pans, [])
  assert.equal(element.style.width, '360px')
  assert.equal(properties['--city-popup-max-height'], '596px')
})

test('constrains popup size to the visible portion of a small map and respects reduced motion', () => {
  const { map, popup, pans, element, properties } = setup(
    { left: -10, right: 256, top: 0, bottom: 200 },
    { mapRect: { left: -50, top: 60, right: 300, bottom: 900 }, reducedMotion: true },
  )
  fitNodePopupInView(map, popup)
  assert.equal(element.style.width, '266px')
  assert.equal(properties['--city-popup-max-height'], '596px')
  assert.deepEqual(pans, [[[-27, -77], { duration: 0 }]])
})
