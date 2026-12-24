import { test } from 'node:test'
import assert from 'node:assert/strict'
import { enableHistoricalHover } from '../src/components/historicalOverlayStyle.js'
import { CITY_INTERACTION_LAYER_ID } from '../src/components/cityInteractions.js'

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
    [`historical-${id}-line`, 'line-opacity', 0.6],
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
  assert.equal(canvas.style.cursor, 'pointer')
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
