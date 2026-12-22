import { test } from 'node:test'
import assert from 'node:assert/strict'
import { enableHistoricalHover } from '../src/components/historicalOverlayStyle.js'

test('highlights only the topmost hovered entity, shows a pointer cursor, brings its border to full opacity, and restores all of that on exit or while drawing', () => {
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
    getLayoutProperty: () => null,
    setLayoutProperty: () => {},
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

test('emphasizes only the hovered label and restores its original font and size', () => {
  const handlers = {}
  const canvasHandlers = {}
  const originalSize = ['interpolate', ['linear'], ['zoom'], 2, 12, 5, 16, 8, 20]
  const properties = new Map([
    ['historical-one-label', { 'text-font': ['Open Sans Semibold'], 'text-size': originalSize }],
    ['historical-two-label', { 'text-font': ['Noto Sans Regular'], 'text-size': 14 }],
  ])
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
    setPaintProperty: () => {},
    getLayoutProperty: (id, name) => properties.get(id)[name],
    setLayoutProperty: (id, name, value) => { properties.get(id)[name] = value },
  }
  const entity = (id) => ({ id, style: { fillOpacity: 0.5, lineWidth: 2, lineColor: '#123456' } })
  const hover = enableHistoricalHover(map, [entity('one'), entity('two')])
  features = [{ layer: { id: 'historical-one-fill' } }]
  handlers.mousemove({ point: [0, 0] })
  assert.deepEqual(properties.get('historical-one-label')['text-font'], ['Noto Sans Bold'])
  assert.deepEqual(properties.get('historical-one-label')['text-size'], ['interpolate', ['linear'], ['zoom'], 2, 15, 5, 20, 8, 25])
  assert.deepEqual(properties.get('historical-two-label')['text-font'], ['Noto Sans Regular'])

  features = [{ layer: { id: 'historical-two-fill' } }]
  handlers.mousemove({ point: [0, 0] })
  assert.deepEqual(properties.get('historical-one-label'), { 'text-font': ['Open Sans Semibold'], 'text-size': originalSize })
  assert.deepEqual(properties.get('historical-two-label')['text-font'], ['Noto Sans Bold'])
  hover.setEnabled(false)
  assert.deepEqual(properties.get('historical-two-label'), { 'text-font': ['Noto Sans Regular'], 'text-size': 14 })
  hover.remove()
})
