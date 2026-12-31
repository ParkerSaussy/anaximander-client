import { test } from 'node:test'
import assert from 'node:assert/strict'
import { enableHistoricalHover } from '../src/components/historicalOverlayStyle.js'
import { CITY_INTERACTION_LAYER_ID, enableCityInteractions } from '../src/components/cityInteractions.js'
import { HISTORICAL_ENTITIES } from '../src/data/historicalEntities.js'
import { buildViewData } from '../src/data/viewInstances.js'

test('bundled and context layers use stronger fills at rest, when selected, and when muted', () => {
  const { entities } = buildViewData({
    layer_instances: [{ id: 'context', name: 'Context layer', node_instance_ids: [] }],
    node_instances: [],
  })
  const all = [...HISTORICAL_ENTITIES, ...entities]
  const paint = new Map()
  const map = {
    getCanvas: () => ({ style: {}, addEventListener() {}, removeEventListener() {} }),
    getLayer: () => true,
    setPaintProperty: (id, property, value) => paint.set(`${id}:${property}`, value),
    on() {},
    off() {},
  }
  const hover = enableHistoricalHover(map, all)
  for (const entity of all) {
    hover.setSelected(entity.id)
    assert.equal(paint.get(`historical-${entity.id}-fill:fill-opacity`), 0.72)
    hover.setSelected(null)
    assert.equal(paint.get(`historical-${entity.id}-fill:fill-opacity`), 0.6)
  }
  hover.setSelected(entities[0].id)
  for (const entity of HISTORICAL_ENTITIES) {
    assert.equal(paint.get(`historical-${entity.id}-fill:fill-opacity`), 0.18)
  }
  hover.remove()
})

test('highlights only the topmost hovered entity without changing labels and restores it on exit or while drawing', () => {
  const handlers = {}
  const canvasHandlers = {}
  const changes = []
  let features = []
  const canvas = {
    style: { cursor: '' },
    addEventListener: (event, handler) => { canvasHandlers[event] = handler },
    removeEventListener: (event) => { delete canvasHandlers[event] },
  }
  const map = {
    on: (event, handler) => { handlers[event] = handler },
    off: (event) => { delete handlers[event] },
    getCanvas: () => canvas,
    getLayer: () => true,
    queryRenderedFeatures: () => features,
    setPaintProperty: (...args) => { changes.push(args) },
    setLayoutProperty: () => { throw new Error('Hover should not change label layout') },
  }
  const entity = (id, lineColor) => ({ id, style: { fillOpacity: 0.5, lineWidth: 2, lineColor } })
  const hoverGroup = (id) => [
    [`historical-${id}-fill`, 'fill-opacity', 0.62],
    [`historical-${id}-line`, 'line-width', 2.6],
    [`historical-${id}-line`, 'line-color', '#000000'],
    [`historical-${id}-line`, 'line-opacity', 1],
  ]
  const restoreGroup = (id, lineColor) => [
    [`historical-${id}-fill`, 'fill-opacity', 0.5],
    [`historical-${id}-line`, 'line-width', 2],
    [`historical-${id}-line`, 'line-color', lineColor],
    [`historical-${id}-line`, 'line-opacity', 0.8],
  ]
  const hover = enableHistoricalHover(map, [entity('one', '#111111'), entity('two', '#222222')])

  features = [{ layer: { id: 'historical-two-fill' } }, { layer: { id: 'historical-one-fill' } }]
  handlers.mousemove({ point: [0, 0] })
  assert.deepEqual(changes, hoverGroup('two'))
  assert.equal(canvas.style.cursor, 'pointer')
  handlers.mousemove({ point: [0, 0] })
  assert.equal(changes.length, 4)

  features = [{ layer: { id: 'historical-one-fill' } }]
  handlers.mousemove({ point: [0, 0] })
  assert.deepEqual(changes.slice(4), [...restoreGroup('two', '#222222'), ...hoverGroup('one')])
  assert.equal(canvas.style.cursor, 'pointer')
  hover.setEnabled(false)
  assert.deepEqual(changes.slice(-4), restoreGroup('one', '#111111'))
  assert.equal(canvas.style.cursor, '')
  handlers.mousemove({ point: [0, 0] })
  assert.equal(changes.length, 16)
  hover.setEnabled(true)
  handlers.mousemove({ point: [0, 0] })
  canvasHandlers.mouseleave()
  assert.deepEqual(changes.slice(-4), restoreGroup('one', '#111111'))
  assert.equal(canvas.style.cursor, '')
  hover.remove()
  assert.deepEqual(handlers, {})
  assert.deepEqual(canvasHandlers, {})
})

test('suppresses and restores layer hover when entering and leaving a visible node', () => {
  const handlers = {}
  const changes = []
  let features = []
  let nodeLayerExists = true
  const canvas = {
    style: { cursor: '' },
    addEventListener() {},
    removeEventListener() {},
  }
  const map = {
    on: (event, handler) => { handlers[event] = handler },
    off() {},
    getCanvas: () => canvas,
    getLayer: (id) => id !== CITY_INTERACTION_LAYER_ID || nodeLayerExists,
    queryRenderedFeatures: (_point, { layers }) => features.filter((feature) => layers.includes(feature.layer.id)),
    setPaintProperty: (...args) => { changes.push(args) },
  }
  const layer = { layer: { id: 'historical-one-fill' } }
  const node = { layer: { id: CITY_INTERACTION_LAYER_ID } }
  const hover = enableHistoricalHover(map, [
    { id: 'one', style: { fillOpacity: 0.5, lineWidth: 2, lineColor: '#111111' } },
  ])
  const move = () => handlers.mousemove({ point: [0, 0] })

  features = [layer]
  move()
  assert.deepEqual(changes[0], ['historical-one-fill', 'fill-opacity', 0.62])

  features = [layer, node]
  move()
  assert.deepEqual(changes[4], ['historical-one-fill', 'fill-opacity', 0.5])
  assert.equal(canvas.style.cursor, '')
  move()
  assert.equal(changes.length, 8)

  features = [layer]
  move()
  assert.deepEqual(changes[8], ['historical-one-fill', 'fill-opacity', 0.62])

  features = [node, layer]
  move()
  assert.deepEqual(changes[12], ['historical-one-fill', 'fill-opacity', 0.5])
  nodeLayerExists = false
  move()
  assert.deepEqual(changes[16], ['historical-one-fill', 'fill-opacity', 0.62])
  hover.remove()
})

test('node and layer cursor ownership survives either hover transition order', () => {
  const handlers = {}
  const canvas = {
    style: {},
    ownerDocument: { defaultView: { matchMedia: () => ({ matches: true }) } },
    addEventListener() {},
    removeEventListener() {},
  }
  let features = []
  const map = {
    getCanvas: () => canvas,
    getLayer: () => true,
    queryRenderedFeatures: () => features,
    setFeatureState() {},
    setPaintProperty() {},
    doubleClickZoom: { enable() {} },
    on: (event, layer, handler) => { handlers[handler ? `${event}:${layer}` : event] = handler ?? layer },
    off() {},
  }
  const popup = { remove() {} }
  const hoverPopup = {
    setLngLat() { return this }, setText() { return this }, addTo() { return this }, remove() {},
  }
  const nodeHover = enableCityInteractions(map, popup, hoverPopup)
  const layerHover = enableHistoricalHover(map, [
    { id: 'one', style: { fillOpacity: 0.5, lineWidth: 2, lineColor: '#111111' } },
  ])
  const node = { id: 1, geometry: { coordinates: [0, 0] }, properties: { name: 'Node' }, layer: { id: CITY_INTERACTION_LAYER_ID } }
  const layer = { layer: { id: 'historical-one-fill' } }
  const moveLayer = () => handlers.mousemove({ point: [0, 0] })
  const moveNode = () => handlers['mousemove:city-hit-targets']({ features: [node], lngLat: { lng: 0 } })
  const leaveNode = () => handlers['mouseleave:city-hit-targets']()

  features = [node, layer]
  moveNode()
  moveLayer()
  assert.equal(canvas.style.cursor, 'pointer')

  features = [layer]
  moveLayer()
  leaveNode()
  assert.equal(canvas.style.cursor, 'pointer')
  moveLayer()
  assert.equal(canvas.style.cursor, 'pointer')

  features = [node, layer]
  moveLayer()
  moveNode()
  assert.equal(canvas.style.cursor, 'pointer')
  features = [layer]
  leaveNode()
  moveLayer()
  assert.equal(canvas.style.cursor, 'pointer')

  features = []
  moveLayer()
  assert.equal(canvas.style.cursor, '')
  nodeHover.remove()
  layerHover.remove()
})

test('focuses the topmost clicked layer unless a node or draw mode takes precedence', () => {
  const handlers = {}
  const calls = []
  let features = []
  const map = {
    on: (event, handler) => { handlers[event] = handler },
    off: (event) => { delete handlers[event] },
    getCanvas: () => ({ style: {}, addEventListener() {}, removeEventListener() {} }),
    getLayer: () => true,
    queryRenderedFeatures: (_point, { layers }) => features.filter((feature) => layers.includes(feature.layer.id)),
    setPaintProperty() {},
  }
  const one = { id: 'one', style: {} }
  const two = { id: 'two', style: {} }
  const hover = enableHistoricalHover(map, [one, two], true, (...args) => calls.push(args))
  const event = { point: [10, 20], lngLat: { lng: 135, lat: 35 } }
  features = [{ layer: { id: 'historical-two-line' } }, { layer: { id: 'historical-one-fill' } }]
  handlers.click(event)
  assert.deepEqual(calls, [[two, event]])
  features.push({ layer: { id: CITY_INTERACTION_LAYER_ID } })
  handlers.click(event)
  assert.equal(calls.length, 1)
  features.pop()
  hover.setEnabled(false)
  handlers.click(event)
  assert.equal(calls.length, 1)
  hover.setEnabled(true)
  features = []
  handlers.click(event)
  assert.equal(calls.length, 1)
  hover.remove()
  assert.equal(handlers.click, undefined)
})

test('keeps selection highlighted through hover, nodes, movement, and disabled interactions', () => {
  const handlers = {}
  const canvasHandlers = {}
  const paint = new Map()
  let features = []
  const canvas = {
    style: {},
    addEventListener: (event, handler) => { canvasHandlers[event] = handler },
    removeEventListener: (event) => { delete canvasHandlers[event] },
  }
  const map = {
    on: (event, handler) => { handlers[event] = handler },
    off: (event) => { delete handlers[event] },
    getCanvas: () => canvas,
    getLayer: () => true,
    queryRenderedFeatures: () => features,
    setPaintProperty: (id, property, value) => { paint.set(`${id}:${property}`, value) },
  }
  const entities = ['one', 'two'].map((id) => ({
    id, style: { fillOpacity: 0.5, lineWidth: 2, lineColor: '#123456' },
  }))
  const hover = enableHistoricalHover(map, entities)
  const assertHighlight = (id, highlighted) => {
    assert.equal(paint.get(`historical-${id}-fill:fill-opacity`), highlighted ? 0.62 : 0.5)
    assert.equal(paint.get(`historical-${id}-line:line-width`), highlighted ? 2.6 : 2)
    assert.equal(paint.get(`historical-${id}-line:line-color`), highlighted ? '#000000' : '#123456')
    assert.equal(paint.get(`historical-${id}-line:line-opacity`), highlighted ? 1 : 0.8)
  }
  const assertMuted = (id) => {
    assert.equal(paint.get(`historical-${id}-fill:fill-opacity`), 0.15)
    assert.equal(paint.get(`historical-${id}-line:line-width`), 2)
    assert.equal(paint.get(`historical-${id}-line:line-color`), '#123456')
    assert.equal(paint.get(`historical-${id}-line:line-opacity`), 0.24)
    assert.equal(paint.get(`historical-${id}-label:text-opacity`), 0.45)
    assert.equal(paint.get(`historical-${id}-label:icon-opacity`), 0.45)
  }
  const move = (...ids) => {
    features = ids.map((id) => ({ layer: { id } }))
    handlers.mousemove({ point: [0, 0] })
  }

  move('historical-one-fill')
  hover.setSelected('one')
  handlers.movestart()
  assertHighlight('one', true)
  assert.equal(paint.get('historical-one-label:text-opacity'), 1)
  assertMuted('two')
  move('historical-two-fill')
  assertHighlight('one', true)
  assertMuted('two')
  move(CITY_INTERACTION_LAYER_ID)
  assertHighlight('one', true)
  assertMuted('two')
  canvasHandlers.mouseleave()
  hover.setEnabled(false)
  assertHighlight('one', true)
  hover.setEnabled(true)

  move('historical-one-fill')
  hover.setSelected('two')
  assertMuted('one')
  assertHighlight('two', true)
  move()
  assertMuted('one')
  assertHighlight('two', true)
  hover.setSelected(null)
  assertHighlight('one', false)
  assertHighlight('two', false)
  assert.equal(paint.get('historical-one-label:text-opacity'), 1)
  assert.equal(paint.get('historical-two-label:text-opacity'), 1)
  assert.equal(paint.get('historical-one-label:icon-opacity'), 1)
  assert.equal(paint.get('historical-two-label:icon-opacity'), 1)
  move('historical-one-fill')
  assertHighlight('one', true)
  move()
  hover.setSelected('one')
  hover.remove()
  assertHighlight('one', false)
  assertHighlight('two', false)
  assert.equal(paint.get('historical-two-label:text-opacity'), 1)
  assert.deepEqual(handlers, {})
  assert.deepEqual(canvasHandlers, {})
})
