import { test } from 'node:test'
import assert from 'node:assert/strict'
import { enableCityInteractions } from '../src/components/cityInteractions.js'

const document = {
  defaultView: { matchMedia: () => ({ matches: true }) },
  createElementNS(_namespace, tag) { return this.createElement(tag) },
  createElement(tag) {
    return {
      tag, children: [], listeners: {}, style: {},
      append(...nodes) { this.children.push(...nodes) },
      addEventListener(event, handler) { this.listeners[event] = handler },
      setAttribute(name, value) { this[name] = value },
      replaceWith(element) { this.replacement = element },
      replaceChildren(...nodes) { this.children = nodes },
      remove() { this.removed = true },
    }
  },
}

function createHoverPopup() {
  return {
    open: false,
    setLngLat(coordinates) { this.coordinates = coordinates; return this },
    setText(text) { this.text = text; return this },
    addTo() { this.open = true; return this },
    remove() { this.open = false; return this },
  }
}

test('node highlight fades in and cancels when hover changes or interactions stop', () => {
  const handlers = {}
  const states = []
  const frames = new Map()
  let nextFrame = 0
  let reducedMotion = false
  const view = {
    performance: { now: () => 100 },
    matchMedia: () => ({ matches: reducedMotion }),
    requestAnimationFrame(callback) { const id = nextFrame++; frames.set(id, callback); return id },
    cancelAnimationFrame(id) { frames.delete(id) },
  }
  const map = {
    getCanvas: () => ({ style: {}, ownerDocument: { ...document, defaultView: view } }),
    setFeatureState: (feature, state) => states.push([feature.id, state]),
    doubleClickZoom: { enable() {} },
    on: (event, layer, handler) => { handlers[handler ? `${event}:${layer}` : event] = handler ?? layer },
    off() {},
  }
  const interactions = enableCityInteractions(map, { remove() {} }, createHoverPopup())
  const hover = (id) => ({
    features: [{ id, geometry: { coordinates: [0, 0] }, properties: { name: `Node ${id}` } }],
    lngLat: { lng: 0 },
  })
  const runFrame = (time) => {
    const [id, callback] = frames.entries().next().value
    frames.delete(id)
    callback(time)
  }

  handlers['mousemove:city-hit-targets'](hover(0))
  assert.deepEqual(states.at(-1), [0, { hover: true, hoverProgress: 0 }])
  runFrame(95)
  assert.deepEqual(states.at(-1), [0, { hoverProgress: 0 }])
  runFrame(175)
  assert.deepEqual(states.at(-1), [0, { hoverProgress: 0.75 }])
  runFrame(250)
  assert.deepEqual(states.at(-1), [0, { hoverProgress: 1 }])
  assert.equal(frames.size, 0)

  handlers['mousemove:city-hit-targets'](hover(1))
  assert.deepEqual(states.at(-2), [0, { hover: false, hoverProgress: 0 }])
  assert.equal(frames.size, 1)
  handlers['mousemove:city-hit-targets'](hover(2))
  assert.deepEqual(states.at(-2), [1, { hover: false, hoverProgress: 0 }])
  assert.equal(frames.size, 1)
  handlers.movestart()
  assert.deepEqual(states.at(-1), [2, { hover: false, hoverProgress: 0 }])
  assert.equal(frames.size, 0)

  reducedMotion = true
  handlers['mousemove:city-hit-targets'](hover(0))
  assert.deepEqual(states.at(-1), [0, { hover: true, hoverProgress: 1 }])
  assert.equal(frames.size, 0)
  interactions.remove()
  assert.deepEqual(states.at(-1), [0, { hover: false, hoverProgress: 0 }])
})

test('site hover highlights the matching node and clears without disturbing map hover', () => {
  const handlers = {}
  const states = []
  const canvas = { style: {}, ownerDocument: document }
  const map = {
    getCanvas: () => canvas,
    setFeatureState: (feature, state) => states.push([feature.id, state]),
    doubleClickZoom: { enable() {} },
    on: (event, layer, handler) => { handlers[handler ? `${event}:${layer}` : event] = handler ?? layer },
    off() {},
  }
  const hoverPopup = createHoverPopup()
  const interactions = enableCityInteractions(map, { remove() {} }, hoverPopup)
  const feature = { id: 4, geometry: { coordinates: [135, 35] }, properties: { name: 'Site' } }
  interactions.setSiteHover(feature, 495)
  assert.deepEqual(states.at(-1), [4, { hover: true, hoverProgress: 1 }])
  assert.equal(hoverPopup.text, 'Site')
  assert.deepEqual(hoverPopup.coordinates, [495, 35])
  assert.equal(hoverPopup.open, true)
  assert.notEqual(canvas.style.cursor, 'pointer')
  handlers['mouseleave:city-hit-targets']()
  assert.equal(hoverPopup.open, true)
  interactions.setSiteHover(null)
  assert.deepEqual(states.at(-1), [4, { hover: false, hoverProgress: 0 }])
  assert.equal(hoverPopup.open, false)

  handlers['mousemove:city-hit-targets']({ features: [feature], lngLat: { lng: 135 } })
  interactions.setSiteHover(null)
  assert.equal(hoverPopup.open, true)
  interactions.setEnabled(false)
  interactions.setSiteHover(feature, 135)
  assert.equal(hoverPopup.open, false)
  interactions.remove()
})

test('site selection focuses the nearest world copy and opens details after the camera settles', () => {
  const handlers = {}
  const once = {}
  const moves = []
  let zoom = 8
  const map = {
    getCanvas: () => ({ style: {}, ownerDocument: document }),
    getContainer: () => ({ getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 700 }) }),
    getCenter: () => ({ lng: 495 }),
    getZoom: () => zoom,
    getMaxZoom: () => 18,
    stop() { if (once.moveend) { const callback = once.moveend; delete once.moveend; callback() } },
    easeTo(options) { moves.push(options) },
    on: (event, layer, handler) => { handlers[handler ? `${event}:${layer}` : event] = handler ?? layer },
    once: (event, handler) => { once[event] = handler },
    off: (event, handler) => {
      if (once[event] === handler) delete once[event]
      if (handlers[event] === handler) delete handlers[event]
    },
    doubleClickZoom: { enable() {} },
  }
  const popup = {
    open: false,
    isOpen() { return this.open },
    setLngLat(coordinates) { this.coordinates = coordinates; return this },
    setDOMContent(content) { this.content = content; return this },
    addTo() { this.open = true; return this },
    remove() { this.open = false; return this },
  }
  const interactions = enableCityInteractions(map, popup, createHoverPopup())
  const feature = { id: 1, geometry: { coordinates: [135, 35] }, properties: { name: 'Site' } }
  const panel = { getBoundingClientRect: () => ({ left: 0, top: 0, right: 400, bottom: 700 }) }
  interactions.focusSite(feature, panel)
  assert.deepEqual(moves[0], { center: [495, 35], zoom: 10.5, offset: [200, 0], duration: 900 })
  assert.equal(popup.open, false)
  const open = once.moveend
  delete once.moveend
  open()
  assert.equal(popup.open, true)
  assert.equal(popup.content.children[0].textContent, 'Site')
  assert.deepEqual(popup.coordinates, [495, 35])

  zoom = 14
  interactions.focusSite(feature, panel)
  assert.equal(moves[1].zoom, 14)
  assert.equal(popup.open, false)
  interactions.focusSite(feature, panel)
  assert.equal(popup.open, false)
  assert.ok(once.moveend)
  interactions.closeDetails()
  assert.equal(once.moveend, undefined)
  interactions.focusSite(feature, panel)
  handlers.dragstart()
  assert.equal(once.moveend, undefined)
  interactions.focusSite(feature, panel)
  interactions.setEnabled(false)
  assert.equal(once.moveend, undefined)
  interactions.setEnabled(true)
  interactions.focusSite(feature, panel)
  interactions.remove()
  assert.equal(once.moveend, undefined)
})

test('city interactions show a pointer and a closable popup, and stop when disabled', () => {
  const handlers = {}
  const states = []
  const canvas = { style: { cursor: '' }, ownerDocument: document }
  const map = {
    getCanvas: () => canvas,
    doubleClickZoom: { isEnabled: () => true, disable() {}, enable() {} },
    setFeatureState: (feature, state) => { states.push([feature.id, state.hover]) },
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
  const hoverPopup = createHoverPopup()
  const interactions = enableCityInteractions(map, popup, hoverPopup)
  const hoverRome = {
    features: [{ id: 0, geometry: { coordinates: [12.5, 41.9] }, properties: { name: 'Rome' } }],
    lngLat: { lng: 372.5 },
  }
  handlers['mousemove:city-hit-targets'](hoverRome)
  assert.equal(canvas.style.cursor, 'pointer')
  assert.deepEqual(states, [[0, true]])
  assert.equal(hoverPopup.text, 'Rome')
  assert.deepEqual(hoverPopup.coordinates, [372.5, 41.9])
  assert.equal(hoverPopup.open, true)
  handlers['mousemove:city-hit-targets'](hoverRome)
  assert.deepEqual(states, [[0, true]])
  handlers['mousemove:city-hit-targets']({
    features: [{ id: 1, geometry: { coordinates: [44.5, 33] }, properties: { name: 'Other' } }],
    lngLat: { lng: 44.5 },
  })
  assert.deepEqual(states, [[0, true], [0, false], [1, true]])
  assert.equal(hoverPopup.text, 'Other')

  const coordinates = [12.5, 41.9]
  const romeClick = {
    features: [{ id: 0, geometry: { coordinates }, properties: { name: 'Rome', founded: '800 BCE - 701 BCE', description: 'A <historic> city.\n\nA second paragraph.' } }],
    lngLat: { lng: 372.5 },
  }
  handlers['click:city-hit-targets'](romeClick)
  assert.deepEqual(popup.coordinates, [372.5, 41.9])
  assert.deepEqual(coordinates, [12.5, 41.9])
  assert.equal(popup.content.children[0].tag, 'strong')
  assert.equal(popup.content.children[0].textContent, 'Rome')
  assert.equal(popup.content.children[1].tag, 'p')
  assert.equal(popup.content.children[1].className, 'city-popup__founded')
  assert.equal(popup.content.children[1].textContent, 'Founded 800 BCE - 701 BCE')
  assert.equal(popup.content.children[2].tag, 'p')
  assert.equal(popup.content.children[2].textContent, 'A <historic> city.\n\nA second paragraph.')
  assert.equal(popup.map, map)

  interactions.closeDetails()
  assert.equal(popup.isOpen(), false)
  handlers['click:city-hit-targets'](romeClick)
  assert.equal(popup.isOpen(), true)

  handlers['click:city-hit-targets'](romeClick)
  assert.equal(popup.isOpen(), false)
  handlers['click:city-hit-targets'](romeClick)
  assert.equal(popup.isOpen(), true)
  const ctesiphonClick = {
    features: [{ id: 1, geometry: { coordinates: [44.575, 33.093] }, properties: { name: 'Ctesiphon', founded: null, description: 'A Persian capital.' } }],
    lngLat: { lng: 44.575 },
  }
  handlers['click:city-hit-targets'](ctesiphonClick)
  assert.equal(popup.isOpen(), true)
  assert.equal(popup.content.children[0].textContent, 'Ctesiphon')
  assert.equal(popup.content.children.length, 2)
  assert.equal(popup.content.children[1].textContent, 'A Persian capital.')
  delete ctesiphonClick.features[0].properties.founded
  popup.remove()
  handlers['click:city-hit-targets'](ctesiphonClick)
  assert.equal(popup.content.children.length, 2)
  assert.equal(popup.content.children[1].textContent, 'A Persian capital.')
  popup.remove()
  handlers['click:city-hit-targets'](ctesiphonClick)
  assert.equal(popup.isOpen(), true)
  handlers['click:city-hit-targets'](romeClick)
  assert.equal(popup.isOpen(), true)
  assert.equal(popup.content.children[0].textContent, 'Rome')

  handlers['mouseleave:city-hit-targets']()
  assert.equal(canvas.style.cursor, '')
  assert.equal(hoverPopup.open, false)
  assert.deepEqual(states.at(-1), [1, false])
  handlers['mousemove:city-hit-targets'](hoverRome)
  interactions.setEnabled(false)
  assert.equal(canvas.style.cursor, '')
  assert.equal(hoverPopup.open, false)
  assert.deepEqual(states.at(-1), [0, false])
  assert.equal(popup.removed, 5)
  handlers['mousemove:city-hit-targets'](hoverRome)
  handlers['click:city-hit-targets']({ features: [] })
  assert.equal(canvas.style.cursor, '')
  interactions.setEnabled(true)
  handlers['mousemove:city-hit-targets'](hoverRome)
  assert.equal(canvas.style.cursor, 'pointer')
  handlers.movestart()
  assert.equal(hoverPopup.open, false)
  assert.deepEqual(states.at(-1), [0, false])
  handlers['mousemove:city-hit-targets'](hoverRome)
  interactions.remove()
  assert.equal(canvas.style.cursor, '')
  assert.equal(hoverPopup.open, false)
  assert.deepEqual(states.at(-1), [0, false])
  assert.equal(popup.removed, 6)
  assert.deepEqual(handlers, {})
})

test('node details show base history before instance history with a divider only when both exist', () => {
  const handlers = {}
  const map = {
    getCanvas: () => ({ style: {}, ownerDocument: document }),
    on: (event, layer, handler) => { handlers[handler ? `${event}:${layer}` : event] = handler ?? layer },
  }
  const popup = {
    isOpen: () => false,
    setLngLat() { return this },
    setDOMContent(content) { this.content = content; return this },
    addTo() { return this },
  }
  enableCityInteractions(map, popup, createHoverPopup())
  const base = 'General <history>.\n\nAnother paragraph.'
  const instance = 'View-specific history.'
  for (const [nodeDescriptionLong, description, expected] of [
    [base, instance, [base, 'divider', instance]],
    [base, '', [base]],
    [null, instance, [instance]],
    [undefined, undefined, []],
    [base, base, [base, 'divider', base]],
  ]) {
    handlers['click:city-hit-targets']({
      features: [{
        id: 0, geometry: { coordinates: [0, 0] },
        properties: { name: 'Node', nodeDescriptionLong, description },
      }],
      lngLat: { lng: 0 },
    })
    assert.deepEqual(popup.content.children.slice(1).map((element) => {
      if (element.tag === 'hr') {
        assert.equal(element.className, 'city-popup__description-divider')
        return 'divider'
      }
      assert.equal(element.tag, 'p')
      assert.equal(element.className, 'city-popup__description')
      return element.textContent
    }), expected)
  }
})

test('node popup reserves an image frame below the title and handles loading and failure', (t) => {
  const handlers = {}
  const map = {
    getCanvas: () => ({ style: {}, ownerDocument: document }),
    on: (event, layer, handler) => { handlers[handler ? `${event}:${layer}` : event] = handler ?? layer },
  }
  const popup = {
    isOpen: () => false,
    setLngLat() { return this },
    setDOMContent(content) { this.content = content; return this },
    addTo() { return this },
  }
  enableCityInteractions(map, popup, createHoverPopup())
  const activate = (image_url) => handlers['click:city-hit-targets']({
    features: [{ id: 0, geometry: { coordinates: [0, 0] }, properties: { name: 'Node', image_url, description: 'History' } }],
    lngLat: { lng: 0 },
  })
  activate('/node.jpg')
  const [title, frame, description] = popup.content.children
  const [loading, image] = frame.children
  assert.equal(title.tag, 'strong')
  assert.equal(frame.className, 'city-popup__image-frame')
  assert.equal(frame['aria-busy'], 'true')
  assert.equal(loading.role, 'status')
  assert.equal(loading['aria-label'], 'Loading node image')
  assert.equal(loading.children[0].className, 'loading-spinner__ring')
  assert.equal(image.tag, 'img')
  assert.equal(image.src, '/node.jpg')
  assert.equal(image.alt, 'Node')
  assert.equal(image.className, 'city-popup__image')
  assert.equal(title.textContent, 'Node')
  assert.equal(description.textContent, 'History')
  assert.equal(image.hidden, true)
  image.naturalWidth = 1200
  image.naturalHeight = 400
  image.listeners.load()
  assert.equal(frame.style.aspectRatio, '3')
  assert.equal(image.hidden, false)
  assert.equal(loading.removed, true)
  assert.equal(frame['aria-busy'], 'false')
  assert.equal(popup.content.children[1], frame)

  activate('/portrait.jpg')
  const portraitFrame = popup.content.children[1]
  const portraitImage = portraitFrame.children[1]
  portraitImage.naturalWidth = 400
  portraitImage.naturalHeight = 1200
  portraitImage.listeners.load()
  assert.equal(portraitFrame.style.aspectRatio, '1.5')

  activate('/broken.jpg')
  const failedFrame = popup.content.children[1]
  const failedImage = failedFrame.children[1]
  const error = t.mock.method(console, 'error', () => {})
  failedImage.listeners.error()
  assert.equal(error.mock.calls.length, 1)
  assert.equal(failedFrame.children.length, 1)
  assert.equal(failedFrame.children[0].textContent, 'Unable to load node image.')
  assert.equal(failedFrame.children[0].role, 'status')
  assert.equal(failedFrame['aria-busy'], 'false')
  activate(null)
  assert.deepEqual(popup.content.children.map(({ tag }) => tag), ['strong', 'p'])
})

test('node titles link to valid detail URLs in a protected new tab and omit missing or unsafe URLs', (t) => {
  const handlers = {}
  const map = {
    getCanvas: () => ({ style: {}, ownerDocument: document }),
    on: (event, layer, handler) => { handlers[handler ? `${event}:${layer}` : event] = handler ?? layer },
  }
  const popup = {
    isOpen: () => false,
    setLngLat() { return this },
    setDOMContent(content) { this.content = content; return this },
    addTo() { return this },
  }
  enableCityInteractions(map, popup, createHoverPopup())
  const activate = (detail_url) => handlers['click:city-hit-targets']({
    features: [{ id: 0, geometry: { coordinates: [0, 0] }, properties: { name: 'Castle', detail_url } }],
    lngLat: { lng: 0 },
  })
  activate('https://example.com/castle')
  const title = popup.content.children[0]
  const link = title.children[0]
  assert.equal(title.textContent, 'Castle')
  assert.equal(link.tag, 'a')
  assert.equal(link.href, 'https://example.com/castle')
  assert.equal(link.target, '_blank')
  assert.equal(link.rel, 'noopener noreferrer')
  assert.equal(link['aria-label'], 'Open details for Castle in a new tab')
  assert.equal(link.children[0].tag, 'svg')
  assert.equal(link.children[0]['aria-hidden'], 'true')
  const warning = t.mock.method(console, 'warn', () => {})
  for (const url of [null, '', 'javascript:alert(1)', 'not a URL']) {
    activate(url)
    assert.equal(popup.content.children[0].children.length, 0)
  }
  assert.equal(warning.mock.calls.length, 2)
})

test('overlapping hit targets select the closest node in the visible world copy', () => {
  const handlers = {}
  const map = {
    getCanvas: () => ({ style: {}, ownerDocument: document }),
    project: ([x, y]) => ({ x, y }),
    setFeatureState() {},
    doubleClickZoom: { isEnabled: () => false, enable() {} },
    on: (event, layer, handler) => { handlers[handler ? `${event}:${layer}` : event] = handler ?? layer },
    off() {},
  }
  const popup = {
    isOpen: () => false,
    setLngLat() { return this },
    setDOMContent(content) { this.content = content; return this },
    addTo() { return this },
    remove() {},
  }
  const hoverPopup = createHoverPopup()
  const interactions = enableCityInteractions(map, popup, hoverPopup)
  const event = {
    features: [
      { id: 0, geometry: { coordinates: [0, 0] }, properties: { name: 'First' } },
      { id: 1, geometry: { coordinates: [2, 0] }, properties: { name: 'Closest' } },
    ],
    point: { x: 362, y: 0 },
    lngLat: { lng: 362 },
    originalEvent: { touches: [{}], timeStamp: 10 },
  }

  handlers['mousemove:city-hit-targets'](event)
  assert.equal(hoverPopup.text, 'Closest')
  handlers['click:city-hit-targets'](event)
  assert.equal(popup.content.children[0].textContent, 'Closest')
  handlers['touchstart:city-hit-targets'](event)
  handlers.touchend({ ...event, originalEvent: { touches: [], timeStamp: 20 } })
  assert.equal(popup.content.children[0].textContent, 'Closest')
  interactions.remove()
})

test('city taps toggle the popup without zoom or duplicate clicks; drags do not select', async () => {
  const handlers = {}
  let zoomEnabled = true
  const map = {
    getCanvas: () => ({ style: { cursor: '' }, ownerDocument: document }),
    setFeatureState() {},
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
  const interactions = enableCityInteractions(map, popup, createHoverPopup())
  const feature = { id: 0, geometry: { coordinates: [12.5, 41.9] }, properties: { name: 'Rome', founded: '800 BCE - 701 BCE', description: 'An ancient city.' } }
  const touchEvent = (time, count, point = { x: 20, y: 30 }) => ({
    features: [feature], point, lngLat: { lng: 12.5 },
    originalEvent: { timeStamp: time, touches: Array(count), cancelable: true, preventDefault() { this.prevented = true } },
  })

  handlers['touchstart:city-hit-targets'](touchEvent(100, 1))
  assert.equal(zoomEnabled, false)
  const end = touchEvent(150, 0)
  handlers.touchend(end)
  assert.equal(end.originalEvent.prevented, true)
  assert.equal(popup.isOpen(), true)
  handlers['click:city-hit-targets']({ ...end, originalEvent: { timeStamp: 160 } })
  assert.equal(popup.isOpen(), true)
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(zoomEnabled, true)

  handlers['touchstart:city-hit-targets'](touchEvent(200, 1))
  handlers.touchend(touchEvent(250, 0))
  assert.equal(popup.isOpen(), false)
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(zoomEnabled, true)

  handlers['touchstart:city-hit-targets'](touchEvent(300, 1))
  handlers.touchmove(touchEvent(320, 1, { x: 50, y: 30 }))
  handlers.touchend(touchEvent(350, 0, { x: 50, y: 30 }))
  assert.equal(popup.isOpen(), false)
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(zoomEnabled, true)

  handlers['touchstart:city-hit-targets'](touchEvent(400, 1))
  handlers.touchstart(touchEvent(410, 2))
  handlers.touchend(touchEvent(420, 1))
  handlers.touchend(touchEvent(430, 0))
  assert.equal(popup.isOpen(), false)
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(zoomEnabled, true)

  let prevented = false
  handlers['dblclick:city-hit-targets']({ preventDefault() { prevented = true } })
  assert.equal(prevented, true)
  zoomEnabled = false
  handlers['touchstart:city-hit-targets'](touchEvent(500, 1))
  handlers.touchend(touchEvent(550, 0))
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(zoomEnabled, false)
  interactions.remove()
  assert.deepEqual(handlers, {})
})
