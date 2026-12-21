import { test } from 'node:test'
import assert from 'node:assert/strict'
import { enableCityInteractions } from '../src/components/cityInteractions.js'

const document = {
  createElement(tag) {
    return { tag, children: [], append(...nodes) { this.children.push(...nodes) } }
  },
}

test('city interactions show a pointer and a closable popup, and stop when disabled', () => {
  const handlers = {}
  const canvas = { style: { cursor: '' }, ownerDocument: document }
  const map = {
    getCanvas: () => canvas,
    doubleClickZoom: { isEnabled: () => true, disable() {}, enable() {} },
    on: (event, layer, handler) => { handlers[handler ? `${event}:${layer}` : event] = handler ?? layer },
    off: (event, layer) => { delete handlers[typeof layer === 'string' ? `${event}:${layer}` : event] },
  }
  const popup = {
    removed: 0,
    open: false,
    isOpen() { return this.open },
    setLngLat(coordinates) { this.coordinates = coordinates; return this },
    setDOMContent(content) { this.content = content; return this },
    addTo(target) { this.map = target; this.open = true; return this },
    remove() { this.removed += 1; this.open = false; return this },
  }
  const interactions = enableCityInteractions(map, popup)
  handlers['mouseenter:city-circles']()
  assert.equal(canvas.style.cursor, 'pointer')

  const coordinates = [12.5, 41.9]
  const romeClick = {
    features: [{ id: 0, geometry: { coordinates }, properties: { name: 'Rome', founded: '800 BCE - 701 BCE', description: 'A <historic> city.' } }],
    lngLat: { lng: 372.5 },
  }
  handlers['click:city-circles'](romeClick)
  assert.deepEqual(popup.coordinates, [372.5, 41.9])
  assert.deepEqual(coordinates, [12.5, 41.9])
  assert.equal(popup.content.children[0].tag, 'strong')
  assert.equal(popup.content.children[0].textContent, 'Rome')
  assert.equal(popup.content.children[1].tag, 'p')
  assert.equal(popup.content.children[1].className, 'city-popup__founded')
  assert.equal(popup.content.children[1].textContent, 'Founded 800 BCE - 701 BCE')
  assert.equal(popup.content.children[2].tag, 'p')
  assert.equal(popup.content.children[2].textContent, 'A <historic> city.')
  assert.equal(popup.map, map)

  handlers['click:city-circles'](romeClick)
  assert.equal(popup.isOpen(), false)
  handlers['click:city-circles'](romeClick)
  assert.equal(popup.isOpen(), true)
  const ctesiphonClick = {
    features: [{ id: 1, geometry: { coordinates: [44.575, 33.093] }, properties: { name: 'Ctesiphon', founded: null, description: 'A Persian capital.' } }],
    lngLat: { lng: 44.575 },
  }
  handlers['click:city-circles'](ctesiphonClick)
  assert.equal(popup.isOpen(), true)
  assert.equal(popup.content.children[0].textContent, 'Ctesiphon')
  assert.equal(popup.content.children.length, 2)
  assert.equal(popup.content.children[1].textContent, 'A Persian capital.')
  delete ctesiphonClick.features[0].properties.founded
  popup.remove()
  handlers['click:city-circles'](ctesiphonClick)
  assert.equal(popup.content.children.length, 2)
  assert.equal(popup.content.children[1].textContent, 'A Persian capital.')
  popup.remove()
  handlers['click:city-circles'](ctesiphonClick)
  assert.equal(popup.isOpen(), true)
  handlers['click:city-circles'](romeClick)
  assert.equal(popup.isOpen(), true)
  assert.equal(popup.content.children[0].textContent, 'Rome')

  handlers['mouseleave:city-circles']()
  assert.equal(canvas.style.cursor, '')
  handlers['mouseenter:city-circles']()
  interactions.setEnabled(false)
  assert.equal(canvas.style.cursor, '')
  assert.equal(popup.removed, 4)
  handlers['mouseenter:city-circles']()
  handlers['click:city-circles']({ features: [] })
  assert.equal(canvas.style.cursor, '')
  interactions.setEnabled(true)
  handlers['mouseenter:city-circles']()
  assert.equal(canvas.style.cursor, 'pointer')
  interactions.remove()
  assert.equal(canvas.style.cursor, '')
  assert.equal(popup.removed, 5)
  assert.deepEqual(handlers, {})
})

test('city taps toggle the popup without zoom or duplicate clicks; drags do not select', async () => {
  const handlers = {}
  let zoomEnabled = true
  const map = {
    getCanvas: () => ({ style: { cursor: '' }, ownerDocument: document }),
    doubleClickZoom: {
      isEnabled: () => zoomEnabled,
      disable: () => { zoomEnabled = false },
      enable: () => { zoomEnabled = true },
    },
    on: (event, layer, handler) => { handlers[handler ? `${event}:${layer}` : event] = handler ?? layer },
    off: (event, layer) => { delete handlers[typeof layer === 'string' ? `${event}:${layer}` : event] },
  }
  const popup = {
    open: false,
    isOpen() { return this.open },
    setLngLat() { return this },
    setDOMContent() { return this },
    addTo() { this.open = true; return this },
    remove() { this.open = false; return this },
  }
  const interactions = enableCityInteractions(map, popup)
  const feature = { id: 0, geometry: { coordinates: [12.5, 41.9] }, properties: { name: 'Rome', founded: '800 BCE - 701 BCE', description: 'An ancient city.' } }
  const touchEvent = (time, count, point = { x: 20, y: 30 }) => ({
    features: [feature], point, lngLat: { lng: 12.5 },
    originalEvent: { timeStamp: time, touches: Array(count), cancelable: true, preventDefault() { this.prevented = true } },
  })

  handlers['touchstart:city-circles'](touchEvent(100, 1))
  assert.equal(zoomEnabled, false)
  const end = touchEvent(150, 0)
  handlers.touchend(end)
  assert.equal(end.originalEvent.prevented, true)
  assert.equal(popup.isOpen(), true)
  handlers['click:city-circles']({ ...end, originalEvent: { timeStamp: 160 } })
  assert.equal(popup.isOpen(), true)
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(zoomEnabled, true)

  handlers['touchstart:city-circles'](touchEvent(200, 1))
  handlers.touchend(touchEvent(250, 0))
  assert.equal(popup.isOpen(), false)
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(zoomEnabled, true)

  handlers['touchstart:city-circles'](touchEvent(300, 1))
  handlers.touchmove(touchEvent(320, 1, { x: 50, y: 30 }))
  handlers.touchend(touchEvent(350, 0, { x: 50, y: 30 }))
  assert.equal(popup.isOpen(), false)
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(zoomEnabled, true)

  handlers['touchstart:city-circles'](touchEvent(400, 1))
  handlers.touchstart(touchEvent(410, 2))
  handlers.touchend(touchEvent(420, 1))
  handlers.touchend(touchEvent(430, 0))
  assert.equal(popup.isOpen(), false)
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(zoomEnabled, true)

  let prevented = false
  handlers['dblclick:city-circles']({ preventDefault() { prevented = true } })
  assert.equal(prevented, true)
  zoomEnabled = false
  handlers['touchstart:city-circles'](touchEvent(500, 1))
  handlers.touchend(touchEvent(550, 0))
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(zoomEnabled, false)
  interactions.remove()
  assert.deepEqual(handlers, {})
})
